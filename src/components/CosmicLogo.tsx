/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface CosmicLogoProps {
  className?: string;
  animate?: boolean;
}

export default function CosmicLogo({ className = "w-12 h-12", animate }: CosmicLogoProps) {
  return (
    <svg 
      viewBox="0 0 500 500" 
      className={`${className} overflow-visible`} 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
    >
      <style>
        {`
          @keyframes logoBob {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-12px); }
          }
          @keyframes logoTilt {
            0%, 100% { transform: rotate(0deg) translateY(0px); }
            50% { transform: rotate(1.5deg) translateY(-3px); }
          }
          @keyframes logoPulse {
            0%, 100% { opacity: 0.75; transform: scale(0.96); }
            50% { opacity: 1; transform: scale(1.04); }
          }
          .logo-bob {
            animation: logoBob 4s ease-in-out infinite;
            transform-origin: center;
          }
          .logo-tilt {
            animation: logoTilt 6s ease-in-out infinite;
            transform-origin: center;
          }
          .logo-pulse {
            animation: logoPulse 3.5s ease-in-out infinite;
            transform-origin: center;
          }
        `}
      </style>

      <defs>
        {/* Main Q Planet gradient */}
        <linearGradient id="qPlanetGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ab47bc" />
          <stop offset="45%" stopColor="#8b5cf6" />
          <stop offset="100%" stopColor="#3b82f6" />
        </linearGradient>

        {/* Outer cosmic glow filter */}
        <filter id="logoGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="12" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>

        {/* Inner cavity dark space gradient */}
        <radialGradient id="innerCavity" cx="50%" cy="50%" r="50%" fx="30%" fy="30%">
          <stop offset="0%" stopColor="#2e1065" />
          <stop offset="70%" stopColor="#1e1548" />
          <stop offset="100%" stopColor="#0f0b29" />
        </radialGradient>

        {/* Saturn Ring gradient */}
        <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#c084fc" stopOpacity="0.4" />
          <stop offset="25%" stopColor="#a78bfa" stopOpacity="0.95" />
          <stop offset="50%" stopColor="#60a5fa" stopOpacity="0.95" />
          <stop offset="75%" stopColor="#818cf8" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#c084fc" stopOpacity="0.4" />
        </linearGradient>

        <linearGradient id="saturnPlanetGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#d946ef" />
          <stop offset="100%" stopColor="#a855f7" />
        </linearGradient>
      </defs>

      {/* 1. LAYER 1: Back Part of the Saturn Ring (will be drawn behind the planet body) */}
      <g>
        {/* Outer Glow of the Ring Back */}
        <path 
          d="M 90,260 C 110,180 340,140 435,210" 
          fill="none" 
          stroke="#a78bfa" 
          strokeWidth="28" 
          strokeLinecap="round" 
          opacity="0.15" 
          filter="url(#logoGlow)"
        />
        {/* Core Ring Back */}
        <path 
          d="M 90,260 C 110,180 340,140 435,210" 
          fill="none" 
          stroke="url(#ringGrad)" 
          strokeWidth="18" 
          strokeLinecap="round" 
        />
      </g>

      {/* 2. LAYER 2: Back Sparkles & Saturn Planet Mini-Logo in top right */}
      <g className="logo-tilt">
        {/* Saturn Mini Planet */}
        <circle cx="395" cy="140" r="22" fill="url(#saturnPlanetGrad)" />
        {/* Ring for mini planet */}
        <ellipse 
          cx="395" 
          cy="140" 
          rx="36" 
          ry="10" 
          transform="rotate(-20 395 140)" 
          fill="none" 
          stroke="#f1c0ff" 
          strokeWidth="5" 
          opacity="0.95" 
        />
      </g>

      {/* 4-point Stars Sparkle Background */}
      <g>
        {/* Top left star */}
        <path d="M 130,160 Q 130,180 150,180 Q 130,180 130,200 Q 130,180 110,180 Q 130,180 130,160 Z" fill="#818cf8" opacity="0.8" />
        {/* Top center mini sparkle */}
        <path d="M 315,115 Q 315,123 323,123 Q 315,123 315,131 Q 315,123 307,123 Q 315,123 315,115 Z" fill="#c084fc" opacity="0.75" />
        {/* Far Left mini sparkle */}
        <path d="M 100,225 Q 100,231 106,231 Q 100,231 100,237 Q 100,231 94,231 Q 100,231 100,225 Z" fill="#93c5fd" opacity="0.6" />
      </g>

      {/* 3. LAYER 3: Main "Q" Planet Body & Q-Tail (bobbing dynamically on y-axis) */}
      <g className="logo-bob">
        {/* Drop shadow / Glow of the Q body */}
        <circle cx="245" cy="235" r="122" fill="#3b82f6" opacity="0.08" filter="url(#logoGlow)" />

        {/* The Sleek Tail of the Q (curving down & rightward) */}
        <path 
          d="M 300,310 C 315,345 350,370 395,335 C 345,325 322,300 315,275 Z" 
          fill="url(#qPlanetGrad)" 
        />

        {/* Circular Sphere body of the Q */}
        <circle cx="245" cy="235" r="122" fill="url(#qPlanetGrad)" />

        {/* Inner cavity cutout forming the circular hole */}
        <circle cx="245" cy="235" r="80" fill="url(#innerCavity)" />

        {/* Elegant Bold Question Mark centered perfectly in the space portal */}
        <text 
          x="245" 
          y="275" 
          fontFamily="Inter, system-ui, sans-serif" 
          fontSize="115" 
          fontWeight="900" 
          fill="#ffffff" 
          textAnchor="middle"
          style={{ userSelect: 'none' }}
        >
          ?
        </text>
      </g>

      {/* 4. LAYER 4: Front Part of the Saturn Ring (drawn IN FRONT of the planet body) */}
      <g>
        {/* Outer Glow of Front Ring */}
        <path 
          d="M 90,260 C 70,345 270,375 435,210" 
          fill="none" 
          stroke="#4f46e5" 
          strokeWidth="28" 
          strokeLinecap="round" 
          opacity="0.12" 
          filter="url(#logoGlow)"
        />
        {/* Core Ring Front */}
        <path 
          d="M 90,260 C 70,345 270,375 435,210" 
          fill="none" 
          stroke="url(#ringGrad)" 
          strokeWidth="18" 
          strokeLinecap="round" 
        />
      </g>

      {/* 5. LAYER 5: Foreground Sparkles & Dust Particles */}
      <g className="logo-pulse">
        {/* Bottom Right Blue Star */}
        <path d="M 385,300 Q 385,315 400,315 Q 385,315 385,330 Q 385,315 370,315 Q 385,315 385,300 Z" fill="#60a5fa" />
        
        {/* Far Right Mini Sparkle */}
        <path d="M 425,215 Q 425,221 431,221 Q 425,221 425,227 Q 425,221 419,221 Q 425,221 425,215 Z" fill="#c084fc" />

        {/* Bottom Left Small Sparkles */}
        <path d="M 175,345 Q 175,355 185,355 Q 175,355 175,365 Q 175,355 165,355 Q 175,355 175,345 Z" fill="#818cf8" opacity="0.9" />
        <path d="M 215,360 Q 215,368 223,368 Q 215,368 215,376 Q 215,368 207,368 Q 215,368 215,360 Z" fill="#93c5fd" opacity="0.75" />
      </g>
    </svg>
  );
}
