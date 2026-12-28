export type LegalLang = 'en' | 'ru' | 'arm';
export type LegalSlug = 'terms' | 'privacy' | 'refund-policy';

export interface LegalSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LegalDocument {
  eyebrow: string;
  title: string;
  subtitle: string;
  updatedLabel: string;
  updatedDate: string;
  sections: LegalSection[];
}

export const MERCHANT_INFO: Record<
  LegalLang,
  {
    heading: string;
    legalNameLabel: string;
    legalNameValue: string;
    tinLabel: string;
    tinValue: string;
    regNumberLabel: string;
    regNumberValue: string;
    addressLabel: string;
    addressValue: string;
    phoneLabel: string;
    phoneValue: string;
    emailLabel: string;
    emailValue: string;
  }
> = {
  en: {
    heading: 'Merchant & Contact Details',
    legalNameLabel: 'Legal Entity (IE / ԱՁ):',
    legalNameValue: 'IE Ani Zakharyan',
    tinLabel: 'TIN / ՀՎՀՀ:',
    tinValue: '78648813',
    regNumberLabel: 'State Registration Number:',
    regNumberValue: '72.714458',
    addressLabel: 'Business Address:',
    addressValue: '4/1 Shahumyan St., Kajaran 3309, Syunik, Armenia',
    phoneLabel: 'Phone:',
    phoneValue: '+374 93 099 236',
    emailLabel: 'Email:',
    emailValue: 'onegacosmetics@gmail.com',
  },
  ru: {
    heading: 'Реквизиты и контакты продавца',
    legalNameLabel: 'Юридическое лицо (ИП / ԱՁ):',
    legalNameValue: 'ИП Ани Захарян',
    tinLabel: 'ИНН / ՀՎՀՀ:',
    tinValue: '78648813',
    regNumberLabel: 'Гос. регистрационный номер:',
    regNumberValue: '72.714458',
    addressLabel: 'Юридический адрес:',
    addressValue: 'Армения, Сюникская область, г. Каджаран 3309, ул. Шаумяна 4/1',
    phoneLabel: 'Телефон:',
    phoneValue: '+374 93 099 236',
    emailLabel: 'Эл. почта:',
    emailValue: 'onegacosmetics@gmail.com',
  },
  arm: {
    heading: 'Վաճառողի տվյալներ և կապ',
    legalNameLabel: 'Իրավաբանական անուն (ԱՁ)․',
    legalNameValue: 'ԱՁ Անի Զախարյան',
    tinLabel: 'ՀՎՀՀ․',
    tinValue: '78648813',
    regNumberLabel: 'Պետ․ գրանցման համար․',
    regNumberValue: '72.714458',
    addressLabel: 'Իրավաբանական հասցե․',
    addressValue: 'ՀՀ, Սյունիքի մարզ, ք. Քաջարան 3309, Շահումյան փ. 4/1',
    phoneLabel: 'Հեռախոս․',
    phoneValue: '+374 93 099 236',
    emailLabel: 'Էլ․ փոստ․',
    emailValue: 'onegacosmetics@gmail.com',
  },
};

export const LEGAL_NAV_LABELS: Record<
  LegalLang,
  {
    terms: string;
    privacy: string;
    'refund-policy': string;
    backToShop: string;
    securePayments: string;
  }
> = {
  en: {
    terms: 'Terms & Conditions',
    privacy: 'Privacy Policy',
    'refund-policy': 'Refund & Cancellation Policy',
    backToShop: 'Back to Shop',
    securePayments: 'Secured online payments via Fast Bank vPOS (ArCa, Visa, Mastercard)',
  },
  ru: {
    terms: 'Условия и положения',
    privacy: 'Политика конфиденциальности',
    'refund-policy': 'Возврат и отмена',
    backToShop: 'Вернуться в магазин',
    securePayments: 'Безопасная онлайн-оплата через Fast Bank vPOS (ArCa, Visa, Mastercard)',
  },
  arm: {
    terms: 'Պայմաններ և դրույթներ',
    privacy: 'Գաղտնիության քաղաքականություն',
    'refund-policy': 'Վերադարձի և չեղարկման քաղաքականություն',
    backToShop: 'Վերադառնալ խանութ',
    securePayments: 'Անվտանգ առցանց վճարումներ Fast Bank vPOS համակարգով (ArCa, Visa, Mastercard)',
  },
};

export const LEGAL_DOCUMENTS: Record<LegalSlug, Record<LegalLang, LegalDocument>> = {
  terms: {
    en: {
      eyebrow: 'Legal & Compliance',
      title: 'Terms & Conditions',
      subtitle:
        'Please read these terms carefully before placing an order on onega.am. By using our online store, you agree to the conditions below.',
      updatedLabel: 'Last updated:',
      updatedDate: 'December 2026',
      sections: [
        {
          id: 'general',
          heading: '1. General Provisions',
          paragraphs: [
            'This document governs the relationship between OnegaShop (onega.am), operated in the Republic of Armenia, and every customer browsing or purchasing cosmetics, skincare, and fragrance products through our website.',
            'All transactions, product descriptions, and obligations are governed by the Civil Code and applicable e-commerce and consumer protection legislation of the Republic of Armenia.',
          ],
        },
        {
          id: 'orders-pricing',
          heading: '2. Ordering & Pricing in AMD',
          paragraphs: [
            'All product prices on onega.am are displayed and charged exclusively in Armenian Drams (AMD), inclusive of all applicable taxes.',
            'Product availability is synchronized regularly with our retail inventory. When you submit an order, the selected stock is temporarily reserved while your payment or phone confirmation is completed. If an online card payment is not completed within 30 minutes, the pending order is automatically canceled and the reserved stock is released.',
          ],
        },
        {
          id: 'payments',
          heading: '3. Payment Methods & Card Security',
          paragraphs: [
            'Customers may choose between two payment methods at checkout:',
          ],
          bullets: [
            'Online Bank Card (ArCa, Visa, Mastercard) processed securely through Fast Bank Virtual POS (vPOS) using encrypted TLS connections and 3D-Secure authentication.',
            'Cash on Delivery (COD) payable in AMD upon receipt of your order.',
          ],
        },
        {
          id: 'delivery',
          heading: '4. Delivery Terms across Armenia',
          paragraphs: [
            'We deliver across Syunik Province (Kajaran, Kapan, Goris, Sisian, Meghri), Yerevan, Gyumri, and other regions of the Republic of Armenia via local courier or postal delivery partners.',
          ],
          bullets: [
            'Kajaran & nearby Syunik cities: typically 1–2 business days.',
            'Yerevan and other regions of Armenia: typically 2–4 business days.',
            'Our team confirms exact delivery timing and address by phone before dispatch.',
          ],
        },
        {
          id: 'responsibility',
          heading: '5. Customer Responsibilities & Authenticity',
          paragraphs: [
            'OnegaShop guarantees that every product sold on onega.am is authentic, properly stored, and within its valid shelf life. Customers are responsible for providing an accurate phone number and delivery address so our courier can reach them promptly.',
          ],
        },
      ],
    },
    ru: {
      eyebrow: 'Правовая информация',
      title: 'Условия и положения',
      subtitle:
        'Пожалуйста, внимательно ознакомьтесь с условиями пользования интернет-магазином onega.am перед оформлением заказа.',
      updatedLabel: 'Последнее обновление:',
      updatedDate: 'Декабрь 2026',
      sections: [
        {
          id: 'general',
          heading: '1. Общие положения',
          paragraphs: [
            'Настоящие Условия регулируют отношения между интернет-магазином OnegaShop (onega.am), действующим в Республике Армения, и покупателем при заказе косметики, средств по уходу и парфюмерии.',
            'Все сделки и обязательства регулируются Гражданским кодексом и законодательством Республики Армения о защите прав потребителей и электронной торговле.',
          ],
        },
        {
          id: 'orders-pricing',
          heading: '2. Оформление заказа и цены в AMD',
          paragraphs: [
            'Все цены на сайте onega.am указаны и оплачиваются исключительно в армянских драмах (AMD) с учётом всех применимых налогов.',
            'Остатки товаров регулярно синхронизируются с нашим магазином. При оформлении заказа выбранные позиции временно резервируются. Если онлайн-оплата картой не завершена в течение 30 минут, неподтверждённый заказ автоматически отменяется, а резерв товара снимается.',
          ],
        },
        {
          id: 'payments',
          heading: '3. Способы оплаты и безопасность платежей',
          paragraphs: [
            'При оформлении заказа доступны следующие способы оплаты:',
          ],
          bullets: [
            'Банковской картой онлайн (ArCa, Visa, Mastercard) через защищённый платёжный шлюз Fast Bank Virtual POS (vPOS) с использованием шифрования TLS и технологии 3D-Secure.',
            'Наличными курьеру при получении заказа (в драмах РА).',
          ],
        },
        {
          id: 'delivery',
          heading: '4. Условия доставки по Армении',
          paragraphs: [
            'Доставка осуществляется по Сюникской области (Каджаран, Капан, Горис, Сисиан, Мегри), в Ереван, Гюмри и другие регионы Республики Армения.',
          ],
          bullets: [
            'Каджаран и города Сюника: обычно 1–2 рабочих дня.',
            'Ереван и другие области Армении: обычно 2–4 рабочих дня.',
            'Перед отправкой наш менеджер связывается с вами по телефону для подтверждения адреса и времени доставки.',
          ],
        },
        {
          id: 'responsibility',
          heading: '5. Гарантия оригинальности и обязанности сторон',
          paragraphs: [
            'OnegaShop гарантирует подлинность всех представленных товаров, надлежащие условия хранения и актуальные сроки годности. Покупатель обязуется указать достоверные контактный номер телефона и адрес доставки.',
          ],
        },
      ],
    },
    arm: {
      eyebrow: 'Իրավական տեղեկատվություն',
      title: 'Պայմաններ և դրույթներ',
      subtitle:
        'Խնդրում ենք ուշադիր կարդալ սույն պայմանները onega.am առցանց խանութում պատվեր գրանցելուց առաջ։ Կայքից օգտվելով՝ դուք համաձայնում եք ստորև ներկայացված դրույթներին։',
      updatedLabel: 'Վերջին թարմացումը․',
      updatedDate: 'Դեկտեմբեր 2026',
      sections: [
        {
          id: 'general',
          heading: '1. Ընդհանուր դրույթներ',
          paragraphs: [
            'Սույն փաստաթուղթը կարգավորում է Հայաստանի Հանրապետությունում գործող OnegaShop (onega.am) առցանց խանութի և հաճախորդի միջև հարաբերությունները՝ կոսմետիկայի, խնամքի միջոցների և օծանելիքի ձեռքբերման գործընթացում։',
            'Բոլոր գործարքները կարգավորվում են ՀՀ քաղաքացիական օրենսգրքով և «Սպառողների իրավունքների պաշտպանության մասին» ՀՀ օրենսդրությամբ։',
          ],
        },
        {
          id: 'orders-pricing',
          heading: '2. Պատվերի ձևակերպում և գներ (ՀՀ դրամ)',
          paragraphs: [
            'onega.am կայքում ներկայացված բոլոր ապրանքների գները նշված են և գանձվում են բացառապես Հայաստանի Հանրապետության դրամով (AMD)՝ ներառյալ կիրառելի հարկերը։',
            'Ապրանքների մնացորդը պարբերաբար համաժամեցվում է մեր խանութի պահեստի հետ։ Պատվեր ձևակերպելիս ընտրված ապրանքները ժամանակավորապես ամրագրվում են։ Եթե քարտային առցանց վճարումը չի ավարտվում 30 րոպեի ընթացքում, պատվերն ավտոմատ կերպով չեղարկվում է, իսկ ամրագրված ապրանքը վերադարձվում է վաճառքի։',
          ],
        },
        {
          id: 'payments',
          heading: '3. Վճարման եղանակներ և քարտային անվտանգություն',
          paragraphs: [
            'Պատվերի ձևակերպման ժամանակ հաճախորդը կարող է ընտրել վճարման հետևյալ եղանակներից մեկը․',
          ],
          bullets: [
            'Առցանց բանկային քարտով (ArCa, Visa, Mastercard)՝ Fast Bank Virtual POS (vPOS) անվտանգ վճարային համակարգի միջոցով (TLS գաղտնագրում և 3D-Secure նույնականացում)։',
            'Կանխիկ վճարում առաքման պահին՝ ՀՀ դրամով։',
          ],
        },
        {
          id: 'delivery',
          heading: '4. Առաքման պայմաններ ՀՀ տարածքում',
          paragraphs: [
            'Առաքումն իրականացվում է Սյունիքի մարզում (Քաջարան, Կապան, Գորիս, Սիսիան, Մեղրի), Երևանում, Գյումրիում և ՀՀ մյուս մարզերում՝ առաքիչի կամ փոստային գործընկերների միջոցով։',
          ],
          bullets: [
            'Քաջարան և Սյունիքի մարզի քաղաքներ՝ սովորաբար 1–2 աշխատանքային օր։',
            'Երևան և ՀՀ այլ մարզեր՝ սովորաբար 2–4 աշխատանքային օր։',
            'Առաքումից առաջ մեր աշխատակիցը հեռախոսով հստակեցնում է առաքման հասցեն և ժամը։',
          ],
        },
        {
          id: 'responsibility',
          heading: '5. Ինքնատիպության երաշխիք և կողմերի պատասխանատվություն',
          paragraphs: [
            'OnegaShop-ը երաշխավորում է վաճառվող բոլոր ապրանքների օրիգինալությունը, պահպանման պատշաճ պայմանները և պիտանիության ժամկետի համապատասխանությունը։ Հաճախորդը պատասխանատու է ճշգրիտ հեռախոսահամար և առաքման հասցե տրամադրելու համար։',
          ],
        },
      ],
    },
  },

  privacy: {
    en: {
      eyebrow: 'Data Protection',
      title: 'Privacy Policy',
      subtitle:
        'How OnegaShop collects, protects, and uses your personal data in accordance with the Law of the Republic of Armenia on Protection of Personal Data.',
      updatedLabel: 'Last updated:',
      updatedDate: 'December 2026',
      sections: [
        {
          id: 'collected-data',
          heading: '1. Information We Collect',
          paragraphs: [
            'We collect only the information strictly necessary to process your orders, deliver products, and provide account features:',
          ],
          bullets: [
            'Account details: name, email address, optional profile picture, and OAuth provider ID (when signing in with Google or Facebook).',
            'Order & delivery details: phone number, city/region, delivery address, and purchased item history.',
            'Technical session data: strictly necessary HttpOnly authentication cookies and aggregated, anonymized storefront analytics.',
            'AI Shopping Assistant (Annie): messages you voluntarily type into the beauty chat assistant are processed securely via our AI provider solely to answer product questions and never include payment card numbers or passwords (please do not share sensitive financial data in chat).',
          ],
        },
        {
          id: 'card-data',
          heading: '2. Payment Card Security (No Card Storage)',
          paragraphs: [
            'OnegaShop NEVER receives, sees, or stores your bank card number, expiration date, CVV/CVC code, or 3D-Secure PIN on our servers.',
            'When you select Bank Card payment, your browser is redirected directly to Fast Bank’s PCI-DSS certified Virtual POS (vPOS) page. We store only the non-sensitive bank transaction reference ID, payment amount in AMD, and verification status (Pending, Paid, Failed, Refunded).',
          ],
        },
        {
          id: 'usage',
          heading: '3. How We Use Your Data',
          paragraphs: [
            'Your personal data is used exclusively to:',
          ],
          bullets: [
            'Confirm, pack, and deliver your orders across Armenia.',
            'Contact you regarding order confirmation, shipping updates, or refund requests.',
            'Prevent fraudulent orders and enforce checkout security.',
          ],
        },
        {
          id: 'sharing',
          heading: '4. Third-Party Sharing',
          paragraphs: [
            'We do not sell or rent customer personal data. Data is shared only with essential service partners solely to complete your order: Fast Bank (for card payment authorization) and delivery/courier partners (only your recipient name, phone number, and delivery address).',
          ],
        },
        {
          id: 'rights',
          heading: '5. Your Rights & Data Deletion',
          paragraphs: [
            'You may review or update your name, phone number, profile picture, and delivery address at any time on your Profile page. To request permanent deletion of your account and personal data, contact us at onegacosmetics@gmail.com or +374 93 099 236.',
          ],
        },
      ],
    },
    ru: {
      eyebrow: 'Защита данных',
      title: 'Политика конфиденциальности',
      subtitle:
        'Как OnegaShop собирает, защищает и использует ваши персональные данные в соответствии с Законом Республики Армения «О защите персональных данных».',
      updatedLabel: 'Последнее обновление:',
      updatedDate: 'Декабрь 2026',
      sections: [
        {
          id: 'collected-data',
          heading: '1. Какие данные мы собираем',
          paragraphs: [
            'Мы собираем только данные, необходимые для оформления и доставки заказов, а также работы вашего личного кабинета:',
          ],
          bullets: [
            'Данные учётной записи: имя, адрес электронной почты, фото профиля (по желанию) и идентификатор входа через Google или Facebook.',
            'Данные для доставки: номер телефона, город/область, адрес доставки и история заказов.',
            'Технические данные: защищённые HttpOnly-cookie для авторизации и обезличенная агрегированная статистика посещаемости.',
            'AI-консультант Энни: сообщения, которые вы добровольно отправляете в чат, безопасно обрабатываются нашим AI-провайдером исключительно для подбора товаров и никогда не содержат данные банковских карт или пароли (пожалуйста, не вводите платёжные данные в чате).',
          ],
        },
        {
          id: 'card-data',
          heading: '2. Безопасность банковских карт (данные карт не хранятся)',
          paragraphs: [
            'OnegaShop НИКОГДА не получает, не обрабатывает и не хранит на своих серверах номер вашей банковской карты, срок её действия, CVV/CVC-код или коды 3D-Secure.',
            'При оплате картой вы перенаправляетесь непосредственно на сертифицированную по стандарту PCI-DSS защищённую страницу Fast Bank Virtual POS (vPOS). В нашей системе сохраняются только идентификатор транзакции, сумма в AMD и статус платежа.',
          ],
        },
        {
          id: 'usage',
          heading: '3. Цели использования данных',
          paragraphs: [
            'Ваши персональные данные используются исключительно для:',
          ],
          bullets: [
            'Подтверждения, сборки и доставки заказов по территории Армении.',
            'Связи с вами по вопросам доставки, наличия товара или возврата средств.',
            'Обеспечения безопасности платежей и защиты от мошенничества.',
          ],
        },
        {
          id: 'sharing',
          heading: '4. Передача данных третьим лицам',
          paragraphs: [
            'Мы не продаём и не передаём персональные данные клиентов в маркетинговых целях. Данные передаются только Fast Bank (для проведения карточного платежа) и службам доставки (имя, телефон и адрес доставки).',
          ],
        },
        {
          id: 'rights',
          heading: '5. Ваши права и удаление данных',
          paragraphs: [
            'Вы можете в любой момент изменить свои контактные данные и адрес доставки в разделе «Профиль». Для запроса на полное удаление аккаунта и персональных данных напишите на onegacosmetics@gmail.com или позвоните по номеру +374 93 099 236.',
          ],
        },
      ],
    },
    arm: {
      eyebrow: 'Տվյալների պաշտպանություն',
      title: 'Գաղտնիության քաղաքականություն',
      subtitle:
        'Ինչպես է OnegaShop-ը հավաքագրում, պահպանում և պաշտպանում ձեր անձնական տվյալները՝ համաձայն «Անձնական տվյալների պաշտպանության մասին» ՀՀ օրենքի։',
      updatedLabel: 'Վերջին թարմացումը․',
      updatedDate: 'Դեկտեմբեր 2026',
      sections: [
        {
          id: 'collected-data',
          heading: '1. Հավաքագրվող տվյալները',
          paragraphs: [
            'Մենք հավաքագրում ենք միայն այն տվյալները, որոնք անհրաժեշտ են պատվերների սպասարկման, առաքման և ձեր հաշվի աշխատանքի համար․',
          ],
          bullets: [
            'Հաշվի տվյալներ՝ անուն, էլ․ փոստի հասցե, պրոֆիլի նկար (ըստ ցանկության) և Google/Facebook մուտքի նույնականացուցիչ։',
            'Պատվերի և առաքման տվյալներ՝ հեռախոսահամար, քաղաք/մարզ, առաքման հասցե և պատվերների պատմություն։',
            'Տեխնիկական տվյալներ՝ անվտանգ HttpOnly նույնականացման cookie-ներ և անանունացված այցելության վիճակագրություն։',
            'AI խորհրդատու Էնի․ չատում ձեր կողմից կամավոր գրված հարցերը անվտանգ մշակվում են մեր AI գործընկերոջ միջոցով բացառապես ապրանքների ընտրությանն օգնելու համար և երբեք չեն ներառում քարտային տվյալներ կամ գաղտնաբառեր (խնդրում ենք չատում չգրել քարտի տվյալներ)։',
          ],
        },
        {
          id: 'card-data',
          heading: '2. Բանկային քարտի տվյալների անվտանգություն',
          paragraphs: [
            'OnegaShop-ը ԵՐԲԵՔ չի ստանում, չի տեսնում և չի պահպանում ձեր բանկային քարտի համարը, վավերականության ժամկետը, CVV/CVC կոդը կամ 3D-Secure գաղտնաբառերը։',
            'Քարտով վճարելիս դուք ուղղորդվում եք անմիջապես Fast Bank-ի PCI-DSS հավաստագրված Virtual POS (vPOS) անվտանգ վճարային էջ։ Մեր համակարգում պահպանվում են միայն գործարքի նույնականացման համարը, գումարը (AMD) և վճարման կարգավիճակը։',
          ],
        },
        {
          id: 'usage',
          heading: '3. Տվյալների օգտագործման նպատակը',
          paragraphs: [
            'Ձեր անձնական տվյալներն օգտագործվում են բացառապես հետևյալ նպատակներով․',
          ],
          bullets: [
            'Պատվերների հաստատում, փաթեթավորում և առաքում ՀՀ տարածքում։',
            'Հաճախորդի հետ կապի հաստատում՝ առաքման կամ վերադարձի հարցերով։',
            'Վճարումների անվտանգության ապահովում և խարդախության կանխարգելում։',
          ],
        },
        {
          id: 'sharing',
          heading: '4. Տվյալների փոխանցում երրորդ կողմերին',
          paragraphs: [
            'Մենք չենք վաճառում և չենք փոխանցում հաճախորդների տվյալները գովազդային նպատակներով։ Տվյալները փոխանցվում են միայն պատվերի կատարման համար անհրաժեշտ գործընկերներին՝ Fast Bank-ին (վճարման իրականացման համար) և առաքման ծառայությանը (անուն, հեռախոսահամար և հասցե)։',
          ],
        },
        {
          id: 'rights',
          heading: '5. Ձեր իրավունքները և տվյալների ջնջումը',
          paragraphs: [
            'Դուք ցանկացած պահի կարող եք խմբագրել ձեր անունը, հեռախոսահամարը և առաքման հասցեն «Իմ պրոֆիլը» էջում։ Հաշվի և անձնական տվյալների վերջնական ջնջման համար կարող եք դիմել onegacosmetics@gmail.com էլ․ հասցեով կամ +374 93 099 236 հեռախոսահամարով։',
          ],
        },
      ],
    },
  },

  'refund-policy': {
    en: {
      eyebrow: 'Returns & Refunds',
      title: 'Refund, Return & Cancellation Policy',
      subtitle:
        'Transparent order cancellation, cosmetics return rules, and card refund timelines in accordance with Armenian consumer protection law.',
      updatedLabel: 'Last updated:',
      updatedDate: 'December 2026',
      sections: [
        {
          id: 'cancellation',
          heading: '1. Order Cancellation Before Dispatch',
          paragraphs: [
            'You may cancel your order free of charge at any time before it is handed over for delivery by calling +374 93 099 236 or emailing onegacosmetics@gmail.com with your Order ID.',
            'For paid card orders canceled before dispatch, a full refund of 100% of the paid amount is initiated back to the original bank card.',
          ],
        },
        {
          id: 'cosmetics-returns',
          heading: '2. Return & Exchange Eligibility (Cosmetics & Perfumery)',
          paragraphs: [
            'Under the Law of the Republic of Armenia on Consumer Rights Protection and applicable hygiene regulations for perfumery and cosmetic goods:',
          ],
          bullets: [
            'Unopened, factory-sealed products in original undamaged packaging may be returned or exchanged within 14 calendar days of receipt with proof of purchase.',
            'For hygiene and safety reasons, opened, unsealed, tested, or used cosmetics, skincare, and fragrances cannot be returned unless the product is defective, expired, or damaged upon delivery.',
            'If you receive a damaged, defective, or wrong item, please notify us within 48 hours of delivery with photos so we can immediately replace the product or issue a full refund at no extra cost.',
          ],
        },
        {
          id: 'refund-method',
          heading: '3. Refund Processing & Timelines',
          paragraphs: [
            'Approved refunds for orders paid online by ArCa, Visa, or Mastercard are returned strictly to the SAME bank card used for the original purchase via Fast Bank vPOS (cash refunds are not issued for card payments, per banking regulations).',
          ],
          bullets: [
            'Refund initiation by OnegaShop: within 1–3 business days after return inspection or cancellation approval.',
            'Bank settlement time: typically 3–10 business days depending on your card-issuing bank (ArCa / Visa / Mastercard).',
            'Cash on Delivery orders are refunded in AMD in cash or by bank transfer as agreed with the customer.',
          ],
        },
        {
          id: 'how-to-request',
          heading: '4. How to Request a Cancellation or Refund',
          paragraphs: [
            'Contact our support team at onegacosmetics@gmail.com or +374 93 099 236, or visit our store at Syunik, Kajaran, Lernagortsner 16/33. Please provide your Order ID, phone number, and reason for return.',
          ],
        },
      ],
    },
    ru: {
      eyebrow: 'Возврат и отмена',
      title: 'Политика возврата и отмены заказов',
      subtitle:
        'Понятные правила отмены заказов, возврата косметической продукции и сроки возврата денежных средств на банковскую карту.',
      updatedLabel: 'Последнее обновление:',
      updatedDate: 'Декабрь 2026',
      sections: [
        {
          id: 'cancellation',
          heading: '1. Отмена заказа до отправки',
          paragraphs: [
            'Вы можете бесплатно отменить заказ в любой момент до его передачи в доставку, позвонив по номеру +374 93 099 236 или написав на onegacosmetics@gmail.com с указанием номера заказа.',
            'При отмене оплаченного картой заказа до отправки возвращается 100% оплаченной суммы на исходную банковскую карту.',
          ],
        },
        {
          id: 'cosmetics-returns',
          heading: '2. Условия возврата и обмена косметики и парфюмерии',
          paragraphs: [
            'В соответствии с Законом Республики Армения «О защите прав потребителей» и санитарно-гигиеническими требованиями к парфюмерно-косметическим товарам:',
          ],
          bullets: [
            'Нераспечатанные товары в неповреждённой заводской упаковке и с сохранёнными пломбами подлежат возврату или обмену в течение 14 календарных дней с момента получения при наличии подтверждения покупки.',
            'По гигиеническим причинам вскрытая, распечатанная или использованная косметика, средства ухода и парфюмерия надлежащего качества возврату не подлежат.',
            'Если товар доставлен повреждённым, с браком или не соответствует заказу, сообщите нам в течение 48 часов с фотографиями — мы бесплатно заменим товар или вернём полную стоимость.',
          ],
        },
        {
          id: 'refund-method',
          heading: '3. Порядок и сроки возврата денежных средств',
          paragraphs: [
            'Возврат средств по заказам, оплаченным онлайн картами ArCa, Visa или Mastercard, осуществляется строго на ту же банковскую карту, с которой была произведена оплата через Fast Bank vPOS (возврат наличными по карточным оплатам не производится).',
          ],
          bullets: [
            'Оформление возврата со стороны OnegaShop: в течение 1–3 рабочих дней после одобрения отмены или проверки возвращённого товара.',
            'Зачисление средств банком-эмитентом: обычно 3–10 рабочих дней в зависимости от банка держателя карты.',
            'По заказам с оплатой наличными возврат производится в AMD наличными или банковским переводом по согласованию.',
          ],
        },
        {
          id: 'how-to-request',
          heading: '4. Как оформить возврат или отмену',
          paragraphs: [
            'Свяжитесь с нами по адресу onegacosmetics@gmail.com, по телефону +374 93 099 236 или обратитесь в наш магазин по адресу: Сюник, Каджаран, ул. Лернагорцнер 16/33, указав номер заказа и контактный телефон.',
          ],
        },
      ],
    },
    arm: {
      eyebrow: 'Վերադարձ և չեղարկում',
      title: 'Վերադարձի և չեղարկման քաղաքականություն',
      subtitle:
        'Պատվերի չեղարկման, կոսմետիկայի վերադարձի և բանկային քարտին գումարի վերադարձի հստակ պայմանները՝ ՀՀ օրենսդրությանը համապատասխան։',
      updatedLabel: 'Վերջին թարմացումը․',
      updatedDate: 'Դեկտեմբեր 2026',
      sections: [
        {
          id: 'cancellation',
          heading: '1. Պատվերի չեղարկում առաքումից առաջ',
          paragraphs: [
            'Դուք կարող եք անվճար չեղարկել ձեր պատվերը ցանկացած պահի՝ մինչև այն առաքիչին հանձնելը՝ զանգահարելով +374 93 099 236 կամ գրելով onegacosmetics@gmail.com՝ նշելով պատվերի համարը։',
            'Առաքումից առաջ չեղարկված քարտային պատվերների դեպքում վճարված գումարի 100%-ը վերադարձվում է նույն բանկային քարտին։',
          ],
        },
        {
          id: 'cosmetics-returns',
          heading: '2. Կոսմետիկայի և օծանելիքի վերադարձի ու փոխանակման պայմաններ',
          paragraphs: [
            'Համաձայն «Սպառողների իրավունքների պաշտպանության մասին» ՀՀ օրենքի և կոսմետիկ-պարֆյումերային ապրանքների հիգիենիկ պահանջների․',
          ],
          bullets: [
            'Չբացված, գործարանային փաթեթավորումը և պաշտպանիչ կնիքները պահպանված ապրանքները կարող են վերադարձվել կամ փոխանակվել ստանալու օրվանից 14 օրացուցային օրվա ընթացքում՝ գնման հաստատման առկայության դեպքում։',
            'Հիգիենայի և անվտանգության նկատառումներից ելնելով՝ բացված, փորձարկված կամ օգտագործված պատշաճ որակի կոսմետիկան, խնամքի միջոցները և օծանելիքը ենթակա չեն վերադարձի։',
            'Եթե ստացված ապրանքը վնասված է, անորակ է կամ չի համապատասխանում պատվերին, խնդրում ենք տեղեկացնել մեզ 48 ժամվա ընթացքում (լուսանկարներով)՝ անվճար փոխարինման կամ գումարի ամբողջական վերադարձի համար։',
          ],
        },
        {
          id: 'refund-method',
          heading: '3. Գումարի վերադարձի կարգը և ժամկետները',
          paragraphs: [
            'ArCa, Visa կամ Mastercard քարտերով առցանց վճարված պատվերների գումարի վերադարձն իրականացվում է բացառապես ՆՈՒՅՆ բանկային քարտին՝ Fast Bank vPOS համակարգի միջոցով (քարտային վճարումների համար կանխիկ վերադարձ չի իրականացվում)։',
          ],
          bullets: [
            'Վերադարձի հաստատում և փոխանցում OnegaShop-ի կողմից՝ չեղարկման կամ ապրանքի ստուգման պահից 1–3 աշխատանքային օրվա ընթացքում։',
            'Գումարի մուտքագրում քարտին՝ սովորաբար 3–10 աշխատանքային օր՝ կախված քարտը թողարկող բանկից։',
            'Կանխիկ վճարված պատվերների գումարը վերադարձվում է ՀՀ դրամով՝ կանխիկ կամ բանկային փոխանցմամբ՝ փոխադարձ համաձայնությամբ։',
          ],
        },
        {
          id: 'how-to-request',
          heading: '4. Ինչպես դիմել վերադարձի կամ չեղարկման համար',
          paragraphs: [
            'Դիմելու համար գրեք onegacosmetics@gmail.com էլ․ հասցեին, զանգահարեք +374 93 099 236 կամ այցելեք մեր խանութ՝ ՀՀ, Սյունիք, Քաջարան, Լեռնագործներ 16/33՝ ներկայացնելով պատվերի համարը և հեռախոսահամարը։',
          ],
        },
      ],
    },
  },
};
