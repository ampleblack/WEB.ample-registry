import React from "react";

interface ShopifyBagIconProps {
  className?: string;
  variant?: "mono" | "mono-dark" | "blue";
}

export function ShopifyBagIcon({
  className = "w-5 h-5",
  variant = "mono",
}: ShopifyBagIconProps) {
  const fill =
    variant === "blue"
      ? "#1d74f5"
      : variant === "mono-dark"
        ? "#000000"
        : "#ffffff";
  const sideFill =
    variant === "blue"
      ? "#1254b8"
      : variant === "mono-dark"
        ? "#3f3f46"
        : "#d4d4d8";
  const letterFill =
    variant === "blue" || variant === "mono-dark" ? "#ffffff" : "#000000";
  const handleStroke =
    variant === "blue"
      ? "#60a5fa"
      : variant === "mono-dark"
        ? "#27272a"
        : "#e4e4e7";

  return (
    <svg
      viewBox="0 0 32 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Bag handle */}
      <path
        d="M11.5 9.5C11.5 6.46 13.51 4 16 4C18.49 4 20.5 6.46 20.5 9.5"
        stroke={handleStroke}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Main bag body */}
      <path
        d="M5.2 9.2L22.8 7.5L25.8 31.2L3.5 33.4L5.2 9.2Z"
        fill={fill}
      />
      {/* Right side fold */}
      <path
        d="M22.8 7.5L27.5 8.8L29.6 29.8L25.8 31.2L22.8 7.5Z"
        fill={sideFill}
      />
      {/* Stylized 'S' */}
      <path
        d="M16.9 16.5C16.2 16 15.3 15.8 14.5 16C13.6 16.2 13 16.8 13.1 17.6C13.2 18.4 14 18.8 15.1 19.2C16.7 19.8 17.7 20.6 17.8 22.1C17.9 23.8 16.5 25.1 14.6 25.4C13.1 25.6 11.7 25.1 10.9 24.4L11.8 22.7C12.5 23.3 13.4 23.6 14.3 23.5C15.1 23.4 15.6 22.9 15.5 22.2C15.4 21.5 14.7 21.1 13.5 20.7C12 20.1 11 19.3 10.9 17.9C10.7 16.3 12 14.8 14.1 14.4C15.4 14.2 16.7 14.5 17.6 15L16.9 16.5Z"
        fill={letterFill}
      />
    </svg>
  );
}

interface EditionsBadgeProps {
  size?: "sm" | "md";
  className?: string;
}

export function EditionsBadge({
  size = "md",
  className = "",
}: EditionsBadgeProps) {
  const dimension = size === "sm" ? 36 : 56;
  const bagSize = size === "sm" ? "w-3.5 h-3.5" : "w-5 h-5";
  const id = size === "sm" ? "editions-ring-sm" : "editions-ring-md";

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: dimension, height: dimension }}
    >
      <svg
        viewBox="0 0 100 100"
        className="w-full h-full animate-[spin_28s_linear_infinite]"
        aria-hidden="true"
      >
        <defs>
          <path
            id={id}
            d="M 50, 50 m -37, 0 a 37,37 0 1,1 74,0 a 37,37 0 1,1 -74,0"
          />
        </defs>
        <text
          fill="#e4e4e7"
          fontSize="10.2"
          fontWeight="600"
          letterSpacing="2.1"
          className="uppercase"
        >
          <textPath href={`#${id}`} startOffset="0%">
            AMPLE REGISTRY • AMPLE REGISTRY •
          </textPath>
        </text>
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <ShopifyBagIcon variant="blue" className={bagSize} />
      </div>
    </div>
  );
}
