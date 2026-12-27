'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';

interface AuthContextType {
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  userRole: string | null;
  userEmail: string | null;
  userName: string | null;
  userAvatar: string | null;
  userPhone: string | null;
  userDeliveryCity: string | null;
  userDeliveryAddress: string | null;
  userCreatedAt: string | null;
  userOrdersCount: number;
  authProviders: {
    hasPassword: boolean;
    googleLinked: boolean;
    facebookLinked: boolean;
  };
  refreshSession: () => Promise<boolean>;
  logout: () => Promise<void>;
  favorites: number[];
  toggleFavorite: (productId: number, currentLikesCount?: number) => Promise<void>;
  getLikesCount: (productId: number, serverLikesCount?: number) => number;
  isLoginModalOpen: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  isFavoritesDrawerOpen: boolean;
  openFavoritesDrawer: () => void;
  closeFavoritesDrawer: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function safeCount(value?: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  const [userPhone, setUserPhone] = useState<string | null>(null);
  const [userDeliveryCity, setUserDeliveryCity] = useState<string | null>(null);
  const [userDeliveryAddress, setUserDeliveryAddress] = useState<string | null>(null);
  const [userCreatedAt, setUserCreatedAt] = useState<string | null>(null);
  const [userOrdersCount, setUserOrdersCount] = useState<number>(0);
  const [authProviders, setAuthProviders] = useState({
    hasPassword: false,
    googleLinked: false,
    facebookLinked: false,
  });

  const [favorites, setFavorites] = useState<number[]>([]);
  const [likeCountOverrides, setLikeCountOverrides] = useState<Record<number, number>>({});
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isFavoritesDrawerOpen, setIsFavoritesDrawerOpen] = useState(false);

  const clearClientState = useCallback(() => {
    setUserRole(null);
    setUserEmail(null);
    setUserName(null);
    setUserAvatar(null);
    setUserPhone(null);
    setUserDeliveryCity(null);
    setUserDeliveryAddress(null);
    setUserCreatedAt(null);
    setUserOrdersCount(0);
    setAuthProviders({ hasPassword: false, googleLinked: false, facebookLinked: false });
    setFavorites([]);
    setLikeCountOverrides({});
    setIsAuthenticated(false);
  }, []);

  const refreshSession = useCallback(async (): Promise<boolean> => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
    try {
      const res = await fetch(`${apiUrl}/api/auth/me`, {
        credentials: 'include',
      });
      if (!res.ok) {
        clearClientState();
        return false;
      }
      const me = await res.json();
      setUserRole(me.role || null);
      setUserEmail(me.email || null);
      setUserName(me.name || null);
      setUserAvatar(me.avatarUrl || null);
      setUserPhone(me.phone || null);
      setUserDeliveryCity(me.deliveryCity || null);
      setUserDeliveryAddress(me.deliveryAddress || null);
      setUserCreatedAt(me.createdAt || null);
      setUserOrdersCount(Number(me.ordersCount ?? 0));
      setAuthProviders({
        hasPassword: Boolean(me.hasPassword),
        googleLinked: Boolean(me.googleLinked),
        facebookLinked: Boolean(me.facebookLinked),
      });
      setFavorites(Array.isArray(me.likedProductIds) ? me.likedProductIds : []);
      setIsAuthenticated(true);
      return true;
    } catch {
      clearClientState();
      return false;
    } finally {
      setIsAuthLoading(false);
    }
  }, [clearClientState]);

  useEffect(() => {
    try {
      localStorage.removeItem('token');
    } catch {}
    refreshSession();
  }, [refreshSession]);

  const logout = useCallback(async () => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
    try {
      await fetch(`${apiUrl}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // Clear local state even if network fails
    } finally {
      clearClientState();
    }
  }, [clearClientState]);

  const getLikesCount = useCallback(
    (productId: number, serverLikesCount?: number): number => {
      if (likeCountOverrides[productId] !== undefined) {
        return likeCountOverrides[productId];
      }
      return safeCount(serverLikesCount);
    },
    [likeCountOverrides],
  );

  const toggleFavorite = useCallback(
    async (productId: number, currentLikesCount?: number) => {
      const wasLiked = favorites.includes(productId);
      const currentCount = getLikesCount(productId, currentLikesCount);
      const optimisticCount = wasLiked ? Math.max(0, currentCount - 1) : currentCount + 1;

      // Optimistic UI update
      setFavorites((prev) =>
        wasLiked ? prev.filter((id) => id !== productId) : [...prev, productId],
      );
      setLikeCountOverrides((prev) => ({ ...prev, [productId]: optimisticCount }));

      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      try {
        const res = await fetch(`${apiUrl}/api/products/${productId}/like`, {
          method: 'POST',
          credentials: 'include',
        });
        if (!res.ok) {
          throw new Error('Failed to toggle like');
        }
        const data = await res.json();
        setFavorites((prev) => {
          const exists = prev.includes(productId);
          if (data.liked && !exists) return [...prev, productId];
          if (!data.liked && exists) return prev.filter((id) => id !== productId);
          return prev;
        });
        setLikeCountOverrides((prev) => ({
          ...prev,
          [productId]: safeCount(data.likesCount),
        }));
      } catch {
        // Revert optimistic update on failure
        setFavorites((prev) =>
          wasLiked
            ? prev.includes(productId)
              ? prev
              : [...prev, productId]
            : prev.filter((id) => id !== productId),
        );
        setLikeCountOverrides((prev) => ({ ...prev, [productId]: currentCount }));
      }
    },
    [favorites, getLikesCount],
  );

  const openLoginModal = () => setIsLoginModalOpen(true);
  const closeLoginModal = () => setIsLoginModalOpen(false);

  const openFavoritesDrawer = () => setIsFavoritesDrawerOpen(true);
  const closeFavoritesDrawer = () => setIsFavoritesDrawerOpen(false);

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        isAuthLoading,
        userRole,
        userEmail,
        userName,
        userAvatar,
        userPhone,
        userDeliveryCity,
        userDeliveryAddress,
        userCreatedAt,
        userOrdersCount,
        authProviders,
        refreshSession,
        logout,
        favorites,
        toggleFavorite,
        getLikesCount,
        isLoginModalOpen,
        openLoginModal,
        closeLoginModal,
        isFavoritesDrawerOpen,
        openFavoritesDrawer,
        closeFavoritesDrawer,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
