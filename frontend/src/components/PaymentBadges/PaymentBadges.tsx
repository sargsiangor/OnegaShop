'use client';

import React from 'react';
import styles from './PaymentBadges.module.css';

interface PaymentBadgesProps {
  compact?: boolean;
  className?: string;
}

export const PaymentBadges: React.FC<PaymentBadgesProps> = ({ compact = false, className }) => {
  return (
    <div
      className={`${styles.badgesRow} ${compact ? styles.compact : ''} ${className || ''}`}
      aria-label="Accepted payment methods: ArCa, Visa, Mastercard"
    >
      {/* ArCa Badge */}
      <span className={styles.badge} title="ArCa">
        <svg
          viewBox="0 0 64 24"
          className={styles.svg}
          role="img"
          aria-label="ArCa"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect x="0.5" y="0.5" width="63" height="23" rx="5" fill="#FFFFFF" stroke="#E5DDD8" />
          <path d="M9 17.5L14.2 6.5H17L22.2 17.5H19.1L18 15H13.1L12 17.5H9ZM14.1 12.6H17.1L15.6 9.1L14.1 12.6Z" fill="#003D8F" />
          <path d="M23.5 9.8H26.1V11.3C26.7 10.2 27.6 9.6 28.9 9.6C29.2 9.6 29.5 9.7 29.7 9.8V12.2C29.4 12.1 29 12 28.5 12C27 12 26.2 12.9 26.2 14.5V17.5H23.5V9.8Z" fill="#003D8F" />
          <path d="M36.7 17.7C33.1 17.7 30.6 15.3 30.6 12C30.6 8.7 33.1 6.3 36.7 6.3C39 6.3 40.9 7.3 41.8 9.1L39.2 10.4C38.7 9.4 37.8 8.8 36.7 8.8C34.8 8.8 33.6 10.1 33.6 12C33.6 13.9 34.8 15.2 36.7 15.2C37.9 15.2 38.8 14.6 39.3 13.6L41.9 14.9C40.9 16.7 39.1 17.7 36.7 17.7Z" fill="#D9232E" />
          <path d="M46.2 17.7C44 17.7 42.6 16.5 42.6 14.8C42.6 13.1 44 12.1 46.6 11.9L48.7 11.7V11.4C48.7 10.4 48 9.9 46.9 9.9C46 9.9 45.3 10.3 45 11L42.8 10.1C43.5 8.5 45 7.7 47.1 7.7C50 7.7 51.4 9.1 51.4 11.7V17.5H48.8V16.4C48.1 17.2 47.2 17.7 46.2 17.7ZM47 15.6C48 15.6 48.7 14.9 48.7 13.9V13.4L47 13.6C45.9 13.7 45.3 14.1 45.3 14.7C45.3 15.3 45.9 15.6 47 15.6Z" fill="#D9232E" />
          <rect x="53.5" y="7.5" width="3" height="3" rx="0.6" fill="#D9232E" />
          <rect x="53.5" y="10.8" width="3" height="3" rx="0.6" fill="#003D8F" />
          <rect x="53.5" y="14.1" width="3" height="3" rx="0.6" fill="#F2A900" />
        </svg>
      </span>

      {/* Visa Badge */}
      <span className={styles.badge} title="Visa">
        <svg
          viewBox="0 0 64 24"
          className={styles.svg}
          role="img"
          aria-label="Visa"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect x="0.5" y="0.5" width="63" height="23" rx="5" fill="#FFFFFF" stroke="#E5DDD8" />
          <path d="M25.6 17.4H22.5L24.5 6.6H27.6L25.6 17.4Z" fill="#1A1F71" />
          <path d="M36.9 6.9C36.3 6.6 35.3 6.3 34.1 6.3C31 6.3 28.8 7.9 28.8 10.2C28.8 11.9 30.3 12.8 31.5 13.4C32.7 14 33.1 14.4 33.1 14.9C33.1 15.7 32.1 16.1 31.2 16.1C29.9 16.1 29.2 15.9 28.1 15.4L27.7 15.2L27.2 18C28 18.4 29.4 18.7 30.9 18.7C34.2 18.7 36.3 17.1 36.3 14.7C36.3 13.4 35.5 12.4 33.7 11.5C32.6 10.9 32 10.6 32 10C32 9.5 32.6 9 33.8 9C34.8 9 35.6 9.2 36.2 9.5L36.5 9.6L36.9 6.9Z" fill="#1A1F71" />
          <path d="M44.5 6.6H42.1C41.4 6.6 40.8 6.8 40.5 7.6L36 17.4H39.3L40 15.5H44L44.4 17.4H47.3L44.5 6.6ZM40.9 13.1C41.2 12.3 42.2 9.8 42.2 9.8C42.2 9.8 42.5 9.1 42.6 8.6L42.8 9.7C42.8 9.7 43.4 12.4 43.6 13.1H40.9Z" fill="#1A1F71" />
          <path d="M20.3 6.6L17.3 14L17 12.4C16.4 10.5 14.7 8.4 12.7 7.4L15.5 17.4H18.8L23.7 6.6H20.3Z" fill="#1A1F71" />
          <path d="M14.5 6.6H9.5L9.4 6.8C13.3 7.8 15.9 10.1 17 12.9L15.9 7.6C15.7 6.9 15.2 6.6 14.5 6.6Z" fill="#F7B600" />
        </svg>
      </span>

      {/* Mastercard Badge */}
      <span className={styles.badge} title="Mastercard">
        <svg
          viewBox="0 0 64 24"
          className={styles.svg}
          role="img"
          aria-label="Mastercard"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect x="0.5" y="0.5" width="63" height="23" rx="5" fill="#FFFFFF" stroke="#E5DDD8" />
          <circle cx="26.5" cy="12" r="6.8" fill="#EB001B" />
          <circle cx="37.5" cy="12" r="6.8" fill="#F79E1B" />
          <path
            d="M32 6.65C33.65 7.9 34.72 9.83 34.72 12C34.72 14.17 33.65 16.1 32 17.35C30.35 16.1 29.28 14.17 29.28 12C29.28 9.83 30.35 7.9 32 6.65Z"
            fill="#FF5F00"
          />
        </svg>
      </span>
    </div>
  );
};

export default PaymentBadges;
