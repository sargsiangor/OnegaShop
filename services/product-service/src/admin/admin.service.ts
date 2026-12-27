import { Injectable, BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import * as ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { Readable } from 'stream';
import {
  CreateProductDto,
  UpdateProductDto,
  CreateCollectionDto,
  UpdateCollectionDto,
  CreateBlogDto,
  UpdateBlogDto,
  isSafeMediaReference,
} from './dto/admin.dto';
import { normalizeCategoryId, normalizeSubcategoryId } from './category-normalizer';
import { detectImageType, mirrorExternalImagesBatch } from './image-mirror.util';
import { CategoryService } from '../category/category.service';
import { DiscountService } from '../discount/discount.service';

const MAX_IMPORT_ROWS = 1000;

export interface ImportProductsOptions {
  mode?: 'upsert' | 'create_only';
  mirrorImages?: boolean;
  zeroMissing?: boolean;
}

function normalizeHeaderKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
}

function unwrapExcelValue(value: any): string | number | boolean | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean' || typeof value === 'number') return value;
  if (typeof value === 'string') return value.trim();
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') {
    if ('hyperlink' in value && typeof value.hyperlink === 'string') {
      return value.hyperlink.trim();
    }
    if ('richText' in value && Array.isArray(value.richText)) {
      return value.richText.map((part: any) => part?.text || '').join('').trim();
    }
    if ('result' in value) {
      return unwrapExcelValue(value.result);
    }
    if ('text' in value && typeof value.text === 'string') {
      return value.text.trim();
    }
  }
  return String(value).trim();
}

function pickColumn(record: Record<string, any>, aliases: string[]): any {
  for (const key of aliases) {
    const val = record[key];
    if (val !== undefined && val !== null && val !== '') {
      return val;
    }
  }
  return undefined;
}

function parseLocalizedText(
  rawBase: any,
  rawEn?: any,
  rawRu?: any,
  rawArm?: any,
): { en: string; ru: string; arm: string } | null {
  const enVal = rawEn !== undefined && rawEn !== null ? String(rawEn).trim() : '';
  const ruVal = rawRu !== undefined && rawRu !== null ? String(rawRu).trim() : '';
  const armVal = rawArm !== undefined && rawArm !== null ? String(rawArm).trim() : '';

  if (enVal || ruVal || armVal) {
    const fallback =
      enVal ||
      armVal ||
      ruVal ||
      (rawBase !== undefined && rawBase !== null ? String(rawBase).trim() : '');
    return {
      en: enVal || fallback,
      ru: ruVal || fallback,
      arm: armVal || fallback,
    };
  }

  if (rawBase === undefined || rawBase === null || rawBase === '') {
    return null;
  }

  if (typeof rawBase === 'string') {
    const trimmed = rawBase.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (typeof parsed === 'object' && parsed !== null) {
          const fallback = parsed.en || parsed.arm || parsed.ru || trimmed;
          return {
            en: String(parsed.en || fallback).trim(),
            ru: String(parsed.ru || fallback).trim(),
            arm: String(parsed.arm || fallback).trim(),
          };
        }
      } catch {
        // Not JSON; fall through as plain string
      }
    }
    return { en: trimmed, ru: trimmed, arm: trimmed };
  }

  const text = String(rawBase).trim();
  return text ? { en: text, ru: text, arm: text } : null;
}

function parseBooleanCell(raw: any): boolean {
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'number') return raw === 1;
  if (typeof raw === 'string') {
    const normalized = raw.trim().toLowerCase();
    return ['true', '1', 'yes', 'y', 'да', 'այո'].includes(normalized);
  }
  return false;
}

function parseNumberCell(raw: any): number {
  if (typeof raw === 'number') return raw;
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/[\s,]+/g, '');
  if (!cleaned) return NaN;
  return Number(cleaned);
}

const ALLOWED_IMAGE_MIMES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

@Injectable()
export class AdminService {
  constructor(
    private prisma: PrismaService,
    private categoryService: CategoryService,
    private discountService: DiscountService,
  ) {}

  async getProducts() {
    const products = await this.prisma.product.findMany({
      orderBy: { id: 'desc' },
      include: { _count: { select: { likedBy: true } } },
    });
    return this.discountService.applyDiscountsToProducts(
      products.map(({ _count, ...rest }) => ({
        ...rest,
        likesCount: _count?.likedBy ?? 0,
      })),
      { includeAdminMeta: true },
    );
  }

  async createProduct(data: CreateProductDto) {
    const roundedPrice = Math.round(data.price);
    const normalizedDiscount =
      data.discountPrice !== null && data.discountPrice !== undefined && data.discountPrice > 0
        ? data.discountPrice
        : null;

    if (normalizedDiscount !== null && normalizedDiscount >= roundedPrice) {
      throw new BadRequestException('Discount price must be lower than the regular price.');
    }

    const productPayload = {
      name: data.name,
      description: data.description ?? null,
      price: roundedPrice,
      discountPrice: normalizedDiscount,
      quantity: data.quantity,
      isAvailable: data.isAvailable ?? true,
      category: data.category,
      subcategory1: data.subcategory1,
      subcategory2: data.subcategory2 || null,
      brand: data.brand || null,
      isNew: data.isNew ?? false,
      image: data.image || null,
    };

    if (data.id !== undefined) {
      try {
        return await this.prisma.product.create({
          data: { id: data.id, ...productPayload },
        });
      } catch (err: any) {
        if (err?.code === 'P2002') {
          throw new ConflictException(`Product ID ${data.id} already exists.`);
        }
        throw err;
      }
    }

    // Generate a 5-digit random ID with bounded retries on P2002 collision
    for (let attempt = 0; attempt < 25; attempt++) {
      const candidateId = crypto.randomInt(10000, 100000);
      try {
        return await this.prisma.product.create({
          data: { id: candidateId, ...productPayload },
        });
      } catch (err: any) {
        if (err?.code === 'P2002') {
          continue;
        }
        throw err;
      }
    }

    throw new ConflictException('Could not generate a unique product ID. Please specify one manually.');
  }

  async updateProduct(id: number, data: UpdateProductDto) {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) {
      throw new NotFoundException(`Product ${id} not found`);
    }

    const effectivePrice =
      data.price !== undefined ? Math.round(data.price) : product.price;
    const nextDiscount =
      data.discountPrice !== undefined
        ? data.discountPrice !== null && data.discountPrice > 0
          ? data.discountPrice
          : null
        : product.discountPrice !== null
          ? Number(product.discountPrice)
          : null;

    if (nextDiscount !== null && nextDiscount >= effectivePrice) {
      throw new BadRequestException('Discount price must be lower than the regular price.');
    }

    return this.prisma.product.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.price !== undefined ? { price: effectivePrice } : {}),
        ...(data.discountPrice !== undefined ? { discountPrice: nextDiscount } : {}),
        ...(data.quantity !== undefined ? { quantity: data.quantity } : {}),
        ...(data.isAvailable !== undefined ? { isAvailable: data.isAvailable } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.subcategory1 !== undefined ? { subcategory1: data.subcategory1 } : {}),
        ...(data.subcategory2 !== undefined ? { subcategory2: data.subcategory2 || null } : {}),
        ...(data.brand !== undefined ? { brand: data.brand || null } : {}),
        ...(data.isNew !== undefined ? { isNew: data.isNew } : {}),
        ...(data.image !== undefined ? { image: data.image || null } : {}),
      },
    });
  }

  async importProducts(
    file: Express.Multer.File,
    options: ImportProductsOptions | 'upsert' | 'create_only' = {},
  ) {
    const resolvedOpts: ImportProductsOptions =
      typeof options === 'string' ? { mode: options } : options;
    const mode = resolvedOpts.mode === 'create_only' ? 'create_only' : 'upsert';
    const mirrorImages = Boolean(resolvedOpts.mirrorImages);
    const zeroMissing = Boolean(resolvedOpts.zeroMissing) && mode === 'upsert';
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (ext !== '.xlsx' && ext !== '.csv') {
      throw new BadRequestException('Only .xlsx and .csv files are supported');
    }

    try {
      const workbook = new ExcelJS.Workbook();
      if (ext === '.csv') {
        await workbook.csv.read(Readable.from(file.buffer));
      } else {
        await workbook.xlsx.load(file.buffer as any);
      }

      const worksheet = workbook.worksheets[0];
      if (!worksheet || worksheet.rowCount < 2) {
        throw new BadRequestException('File is empty');
      }

      const headerRow = worksheet.getRow(1);
      const headers: string[] = [];
      headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        const val = unwrapExcelValue(cell.value);
        headers[colNumber] = val !== null ? normalizeHeaderKey(String(val)) : '';
      });

      const rows: Array<{ rowNum: number; data: Record<string, any> }> = [];
      worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
        if (rowNumber === 1) return;
        const record: Record<string, any> = {};
        let hasAnyValue = false;
        row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
          const key = headers[colNumber];
          if (key) {
            const unwrapped = unwrapExcelValue(cell.value);
            if (unwrapped !== null && unwrapped !== '') {
              record[key] = unwrapped;
              hasAnyValue = true;
            }
          }
        });
        if (hasAnyValue) {
          rows.push({ rowNum: rowNumber, data: record });
        }
      });

      if (rows.length === 0) {
        throw new BadRequestException('File contains no product rows');
      }
      if (rows.length > MAX_IMPORT_ROWS) {
        throw new BadRequestException(
          `Spreadsheet exceeds the maximum of ${MAX_IMPORT_ROWS} rows per import.`,
        );
      }

      // Pre-fetch existing IDs + live DB category aliases in parallel
      const [existingProducts, liveNormalizer] = await Promise.all([
        this.prisma.product.findMany({ select: { id: true } }),
        this.categoryService.buildLiveCategoryNormalizer(),
      ]);
      const existingIds = new Set<number>(existingProducts.map((p) => p.id));
      const usedIds = new Set<number>(existingIds);
      const seenFileIds = new Set<number>();

      const productsToCreate: any[] = [];
      const productsToUpdate: Array<{ id: number; data: any }> = [];

      for (const { rowNum, data: row } of rows) {
        const rawCode = pickColumn(row, ['code', 'sku', 'id', 'product id', 'article']);
        const rawName = pickColumn(row, ['name', 'product name', 'title']);
        const rawCategory = pickColumn(row, ['category', 'cat']);
        const rawSub1 = pickColumn(row, ['subcat1', 'subcategory1', 'subcat 1', 'subcategory 1']);
        const rawSub2 = pickColumn(row, ['subcat2', 'subcategory2', 'subcat 2', 'subcategory 2']);
        const rawPrice = pickColumn(row, ['price', 'retail price']);
        const rawDiscount = pickColumn(row, ['discountprice', 'discount price', 'sale price']);
        const rawQty = pickColumn(row, ['quantity', 'qty', 'stock', 'rem', 'remainder']);
        const rawBrand = pickColumn(row, ['brand', 'manufacturer']);
        const rawNew = pickColumn(row, ['new', 'isnew', 'is new']);
        const rawDesc = pickColumn(row, ['description', 'desc']);
        const rawImg = pickColumn(row, [
          'link to picture',
          'picture',
          'image',
          'image url',
          'photo',
          'img',
          'link',
        ]);

        const nameObj = parseLocalizedText(
          rawName,
          row['name en'],
          row['name ru'],
          row['name arm'],
        );

        if (!nameObj || !rawCategory || !rawSub1 || rawPrice === undefined) {
          throw new BadRequestException(
            `Missing required fields (Name, Category, Subcat1, Price) at row ${rowNum}`,
          );
        }

        const parsedPriceNum = parseNumberCell(rawPrice);
        if (!Number.isFinite(parsedPriceNum) || parsedPriceNum < 0) {
          throw new BadRequestException(`Invalid price at row ${rowNum}`);
        }
        const parsedPrice = Math.round(parsedPriceNum);

        let parsedDiscount: number | null = null;
        if (rawDiscount !== undefined) {
          const discNum = parseNumberCell(rawDiscount);
          if (!Number.isFinite(discNum) || discNum <= 0 || discNum >= parsedPrice) {
            throw new BadRequestException(
              `Invalid discount price at row ${rowNum} (must be > 0 and < regular price)`,
            );
          }
          parsedDiscount = discNum;
        }

        const parsedQtyNum = rawQty !== undefined ? parseNumberCell(rawQty) : 0;
        if (!Number.isFinite(parsedQtyNum) || parsedQtyNum < 0) {
          throw new BadRequestException(`Invalid quantity at row ${rowNum}`);
        }
        const parsedQty = Math.round(parsedQtyNum);

        let productId: number;
        let shouldUpdate = false;

        if (rawCode !== undefined) {
          const parsedCode = parseInt(String(rawCode).trim(), 10);
          if (isNaN(parsedCode) || parsedCode <= 0) {
            throw new BadRequestException(`Invalid Code / ID "${rawCode}" at row ${rowNum}`);
          }
          if (seenFileIds.has(parsedCode)) {
            throw new BadRequestException(
              `Duplicate Code ${parsedCode} inside spreadsheet (row ${rowNum}).`,
            );
          }
          seenFileIds.add(parsedCode);

          if (existingIds.has(parsedCode)) {
            if (mode === 'create_only') {
              throw new ConflictException(
                `Product Code ${parsedCode} already exists (row ${rowNum}). Enable "Update existing products" to sync.`,
              );
            }
            shouldUpdate = true;
          } else {
            usedIds.add(parsedCode);
          }
          productId = parsedCode;
        } else {
          let candidateId = 0;
          let found = false;
          for (let attempt = 0; attempt < 50; attempt++) {
            candidateId = crypto.randomInt(10000, 100000);
            if (!usedIds.has(candidateId)) {
              found = true;
              break;
            }
          }
          if (!found) {
            throw new ConflictException(`Unable to generate unique ID at row ${rowNum}`);
          }
          productId = candidateId;
          usedIds.add(productId);
        }

        const descObj = parseLocalizedText(
          rawDesc,
          row['description en'],
          row['description ru'],
          row['description arm'],
        );

        const normalizedCategory =
          liveNormalizer?.normalizeCategory(String(rawCategory)) ||
          normalizeCategoryId(String(rawCategory));
        const normalizedSub1 =
          liveNormalizer?.normalizeSubcategory(normalizedCategory, String(rawSub1)) ||
          normalizeSubcategoryId(normalizedCategory, String(rawSub1));
        const normalizedSub2 = rawSub2
          ? liveNormalizer?.normalizeSubcategory(normalizedSub1, String(rawSub2)) ||
            normalizeSubcategoryId(normalizedSub1, String(rawSub2))
          : null;

        const cleanedImage = rawImg !== undefined ? String(rawImg).trim() : null;
        if (cleanedImage && !isSafeMediaReference(cleanedImage)) {
          throw new BadRequestException(
            `Invalid image URL at row ${rowNum}. Use /uploads/..., http(s)://..., or a short emoji.`,
          );
        }

        const productFields = {
          name: nameObj,
          description: descObj,
          price: parsedPrice,
          ...(rawDiscount !== undefined ? { discountPrice: parsedDiscount } : {}),
          quantity: parsedQty,
          category: normalizedCategory,
          subcategory1: normalizedSub1,
          subcategory2: normalizedSub2,
          brand: rawBrand !== undefined ? String(rawBrand).trim() || null : null,
          isNew: parseBooleanCell(rawNew),
          image: cleanedImage,
        };

        if (shouldUpdate) {
          productsToUpdate.push({ id: productId, data: productFields });
        } else {
          productsToCreate.push({ id: productId, ...productFields });
        }
      }

      // Optionally mirror external http(s) images into local uploads/ with SSRF protection
      let mirroredImages = 0;
      let mirrorFailed = 0;
      if (mirrorImages) {
        const uploadsPath = path.join(process.cwd(), 'uploads');
        const allUrls: string[] = [];
        for (const p of productsToCreate) {
          if (typeof p.image === 'string' && /^https?:\/\//i.test(p.image)) {
            allUrls.push(p.image);
          }
        }
        for (const u of productsToUpdate) {
          if (typeof u.data.image === 'string' && /^https?:\/\//i.test(u.data.image)) {
            allUrls.push(u.data.image);
          }
        }

        const { mapped, failedCount } = await mirrorExternalImagesBatch(allUrls, uploadsPath);
        mirroredImages = mapped.size;
        mirrorFailed = failedCount;

        for (const p of productsToCreate) {
          if (typeof p.image === 'string' && mapped.has(p.image)) {
            p.image = mapped.get(p.image)!;
          }
        }
        for (const u of productsToUpdate) {
          if (typeof u.data.image === 'string' && mapped.has(u.data.image)) {
            u.data.image = mapped.get(u.data.image)!;
          }
        }
      }

      const importedIds = [
        ...productsToCreate.map((p) => p.id),
        ...productsToUpdate.map((u) => u.id),
      ];

      const txOps: any[] = [
        ...productsToCreate.map((p) => this.prisma.product.create({ data: p })),
        ...productsToUpdate.map((u) =>
          this.prisma.product.update({ where: { id: u.id }, data: u.data }),
        ),
      ];

      if (zeroMissing && importedIds.length > 0) {
        txOps.push(
          this.prisma.product.updateMany({
            where: {
              id: { notIn: importedIds },
              quantity: { gt: 0 },
            },
            data: { quantity: 0 },
          }),
        );
      }

      const txResults = await this.prisma.$transaction(txOps);
      const zeroedOut =
        zeroMissing && importedIds.length > 0
          ? Number(txResults[txResults.length - 1]?.count ?? 0)
          : 0;

      const created = productsToCreate.length;
      const updated = productsToUpdate.length;
      const total = created + updated;

      const summaryParts = [`${created} created`, `${updated} updated`];
      if (zeroedOut > 0) summaryParts.push(`${zeroedOut} set out-of-stock`);
      if (mirrorImages) {
        summaryParts.push(
          mirrorFailed > 0
            ? `${mirroredImages} images cached (${mirrorFailed} kept external)`
            : `${mirroredImages} images cached locally`,
        );
      }

      return {
        message: `Imported ${total} products (${summaryParts.join(', ')}).`,
        created,
        updated,
        zeroedOut,
        mirroredImages,
        mirrorFailed,
        total,
      };
    } catch (error: any) {
      if (error instanceof ConflictException || error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException('Failed to parse spreadsheet file');
    }
  }

  async getOrders() {
    return this.prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
        payments: {
          select: {
            id: true,
            provider: true,
            providerOrderId: true,
            status: true,
            amount: true,
            currency: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                image: true,
                price: true,
              },
            },
          },
        },
      },
    });
  }

  async applyOrder(orderId: string) {
    return this.prisma.$transaction(async (tx) => {
      // Atomically transition PENDING -> APPLIED to prevent double-apply races.
      // Stock is already reserved at order creation (and respected during ArmSoft sync).
      const transitioned = await tx.order.updateMany({
        where: { id: orderId, status: 'PENDING' },
        data: { status: 'APPLIED' },
      });

      if (transitioned.count === 0) {
        const existing = await tx.order.findUnique({ where: { id: orderId } });
        if (!existing) {
          throw new NotFoundException(`Order ${orderId} not found`);
        }
        throw new BadRequestException(`Order ${orderId} is already ${existing.status}`);
      }

      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });

      if (!order) {
        throw new NotFoundException(`Order ${orderId} not found`);
      }

      return order;
    });
  }

  async cancelOrder(orderId: string) {
    return this.prisma.$transaction(async (tx) => {
      const transitioned = await tx.order.updateMany({
        where: { id: orderId, status: 'PENDING' },
        data: { status: 'CANCELED' },
      });

      if (transitioned.count === 0) {
        const existing = await tx.order.findUnique({ where: { id: orderId } });
        if (!existing) {
          throw new NotFoundException(`Order ${orderId} not found`);
        }
        throw new BadRequestException(`Order ${orderId} is already ${existing.status}`);
      }

      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: {
          user: { select: { id: true, email: true, name: true } },
          items: {
            include: {
              product: { select: { id: true, name: true, image: true, price: true } },
            },
          },
        },
      });

      // Restore stock that was reserved when the PENDING order was placed
      if (order?.items?.length) {
        for (const item of order.items) {
          if (item.quantity > 0) {
            await tx.product.updateMany({
              where: { id: item.productId },
              data: { quantity: { increment: item.quantity } },
            });
          }
        }
      }

      return order;
    });
  }

  async deleteProduct(id: number) {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) {
      throw new NotFoundException(`Product ${id} not found`);
    }
    try {
      await this.prisma.product.delete({ where: { id } });
      return { success: true };
    } catch (err: any) {
      if (err?.code === 'P2003') {
        throw new ConflictException(
          'This product is linked to existing orders and cannot be permanently deleted. Deactivate it instead.',
        );
      }
      throw err;
    }
  }

  async uploadFile(file: Express.Multer.File) {
    if (!ALLOWED_IMAGE_MIMES[file.mimetype]) {
      throw new BadRequestException(
        'Unsupported file type. Only JPEG, PNG, WebP, and GIF images are allowed.',
      );
    }

    const detected = detectImageType(file.buffer);
    if (!detected || detected.mime !== file.mimetype) {
      throw new BadRequestException('File contents do not match a valid JPEG, PNG, WebP, or GIF image.');
    }

    const uploadsPath = path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadsPath)) {
      fs.mkdirSync(uploadsPath, { recursive: true });
    }

    // Use safe extension derived from validated magic bytes, never from originalname
    const filename = `${crypto.randomBytes(16).toString('hex')}${detected.ext}`;
    const filePath = path.join(uploadsPath, filename);

    fs.writeFileSync(filePath, file.buffer);

    return { url: `/uploads/${filename}` };
  }

  // Collections
  async getCollections() {
    return this.prisma.featuredCollection.findMany({
      include: { products: true },
    });
  }

  async createCollection(data: CreateCollectionDto) {
    try {
      return await this.prisma.featuredCollection.create({
        data: {
          title: data.title,
          handle: data.handle,
          products: data.productIds
            ? {
                connect: data.productIds.map((id: number) => ({ id })),
              }
            : undefined,
        },
        include: { products: true },
      });
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw new ConflictException(`A collection with handle "${data.handle}" already exists.`);
      }
      throw err;
    }
  }

  async updateCollection(id: string, data: UpdateCollectionDto) {
    try {
      return await this.prisma.featuredCollection.update({
        where: { id },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.handle !== undefined ? { handle: data.handle } : {}),
          products: data.productIds
            ? {
                set: data.productIds.map((pid: number) => ({ id: pid })),
              }
            : undefined,
        },
        include: { products: true },
      });
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw new ConflictException(`A collection with handle "${data.handle}" already exists.`);
      }
      throw err;
    }
  }

  async deleteCollection(id: string) {
    await this.prisma.featuredCollection.delete({ where: { id } });
    return { success: true };
  }

  // Blogs
  async getBlogs() {
    return this.prisma.blogPost.findMany({
      orderBy: { date: 'desc' },
    });
  }

  async createBlog(data: CreateBlogDto) {
    return this.prisma.blogPost.create({
      data: {
        title: data.title,
        subtitle: data.subtitle ?? null,
        content: data.content,
        date: data.date ? new Date(data.date) : undefined,
        images: data.images || [],
      },
    });
  }

  async updateBlog(id: string, data: UpdateBlogDto) {
    return this.prisma.blogPost.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.subtitle !== undefined ? { subtitle: data.subtitle } : {}),
        ...(data.content !== undefined ? { content: data.content } : {}),
        ...(data.date !== undefined ? { date: new Date(data.date) } : {}),
        ...(data.images !== undefined ? { images: data.images } : {}),
      },
    });
  }

  async deleteBlog(id: string) {
    await this.prisma.blogPost.delete({ where: { id } });
    return { success: true };
  }
}
