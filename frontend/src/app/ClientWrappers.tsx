"use client";

import { useAuth } from "@/context/AuthContext";
import LoginModal from "@/components/LoginModal/LoginModal";
import FavoritesDrawer from "@/components/FavoritesDrawer/FavoritesDrawer";
import StorefrontAnnie from "@/components/AnnieAssistant/StorefrontAnnie";

// Helper component to use the context hook
export const LoginModalWrapper = () => {
  const { isLoginModalOpen, closeLoginModal } = useAuth();
  return <LoginModal isOpen={isLoginModalOpen} onClose={closeLoginModal} />;
};

// Helper component to use the context hook
export const FavoritesDrawerWrapper = () => {
  const { isFavoritesDrawerOpen, closeFavoritesDrawer } = useAuth();
  return <FavoritesDrawer isOpen={isFavoritesDrawerOpen} onClose={closeFavoritesDrawer} />;
};

export const StorefrontAnnieWrapper = () => {
  return <StorefrontAnnie />;
};
