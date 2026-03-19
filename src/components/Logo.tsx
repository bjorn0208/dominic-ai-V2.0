import React from 'react';

export default function Logo({ className = "size-8", onClick }: { className?: string, onClick?: () => void }) {
  return (
    <svg 
      viewBox="0 0 32 32" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      onClick={onClick}
    >
      <defs>
        <linearGradient id="logo-gradient" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F46E5" />
          <stop offset="1" stopColor="#9333EA" />
        </linearGradient>
      </defs>
      {/* Top Left: Quarter Circle */}
      <path d="M16 0C7.16344 0 0 7.16344 0 16H16V0Z" fill="url(#logo-gradient)" />
      {/* Top Right: Circle */}
      <circle cx="24" cy="8" r="6" fill="url(#logo-gradient)" />
      {/* Bottom Left: Circle */}
      <circle cx="8" cy="24" r="6" fill="url(#logo-gradient)" />
      {/* Bottom Right: Quarter Circle */}
      <path d="M16 32C24.8366 32 32 24.8366 32 16H16V32Z" fill="url(#logo-gradient)" />
    </svg>
  );
}
