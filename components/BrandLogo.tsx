'use client';

import React from 'react';

interface BrandLogoProps {
  variant?: 'onDark' | 'onLight';
  size?: 'sm' | 'md' | 'lg';
}

export function BrandLogo({ variant = 'onDark', size = 'md' }: BrandLogoProps) {
  const iconSize = size === 'lg' ? 38 : size === 'sm' ? 24 : 32;
  const textClass =
    size === 'lg'
      ? 'text-3xl'
      : size === 'sm'
      ? 'text-lg'
      : 'text-[22px]';

  const mainTextColor =
    variant === 'onDark'
      ? 'text-white'
      : 'text-[#1E40AF] dark:text-white';

  const aiTextColor =
    variant === 'onDark'
      ? 'text-[#34F59D]'
      : 'text-[#16A34A] dark:text-[#34F59D]';

  const pinFill = variant === 'onDark' ? '#1E40AF' : '#FFFFFF';
  const pinStroke = variant === 'onDark' ? '#FFFFFF' : '#1E40AF';
  const shieldLeft = variant === 'onDark' ? '#FFFFFF' : '#1E40AF';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 40 44"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Outer teardrop pin outline with #1E40AF cavity */}
        <path
          d="M20 3C11.163 3 4 10.163 4 19C4 28.45 15.85 38.65 19.05 41.35C19.6 41.82 20.4 41.82 20.95 41.35C24.15 38.65 36 28.45 36 19C36 10.163 28.837 3 20 3Z"
          fill={pinFill}
          stroke={pinStroke}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />

        {/* Inner dark ring accent */}
        <circle
          cx="20"
          cy="18.5"
          r="10.2"
          fill={variant === 'onDark' ? '#0A246B' : '#EFF3FA'}
        />

        {/* Two-tone guardian shield */}
        <path
          d="M20 10.2L14.3 12.6V16.8C14.3 20.3 16.7 23.3 20 24.4V10.2Z"
          fill={shieldLeft}
        />
        <path
          d="M20 10.2L25.7 12.6V16.8C25.7 20.3 23.3 23.3 20 24.4V10.2Z"
          fill="#4EF8A6"
        />

        {/* Vivid green collar silhouette below shield */}
        <path
          d="M12.4 25.6C13.4 22.8 15.8 21.8 17.7 22.8L20 24.8L22.3 22.8C24.2 21.8 26.6 22.8 27.6 25.6C25.4 28.9 22.3 31.6 20 33.4C17.7 31.6 14.6 28.9 12.4 25.6Z"
          fill="#22C55E"
        />
        <path
          d="M16.9 23.2L20 26.3L23.1 23.2L21.9 27.2L20 29L18.1 27.2L16.9 23.2Z"
          fill="#6BFFB8"
        />
      </svg>

      <span className={`font-display font-bold tracking-tight ${textClass} ${mainTextColor}`}>
        Sinaliz<span className={aiTextColor}>Ai</span>
      </span>
    </span>
  );
}
