import React from "react";

export function PaymentLogos() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-12 opacity-50 hover:opacity-70 transition-opacity">
      <div className="flex items-center gap-2">
        <svg className="w-12 h-12" viewBox="0 0 24 24" fill="none">
          <rect
            width="24"
            height="24"
            rx="4"
            fill="#635BFF"
            fillOpacity="0.1"
          />
          <path
            d="M13.3 9.5c0-.9-.7-1.3-1.8-1.3-1.5 0-3.4.5-4.8 1.3V6.4c1.5-.7 3-1 4.8-1 2.5 0 4.3 1.3 4.3 3.5v7.6h-2.5v-.9c-.8.7-2 1.2-3.4 1.2-2.2 0-3.8-1.3-3.8-3.3 0-2.1 1.6-3.2 4.5-3.2h2.8v-.8zm0 3.4h-2.4c-1.5 0-2.2.5-2.2 1.4 0 .8.6 1.3 1.7 1.3 1.2 0 2.3-.5 2.9-1.1v-1.6z"
            fill="#635BFF"
          />
        </svg>
        <span className="text-sm text-gray-400 font-medium">Stripe</span>
      </div>
      <div className="flex items-center gap-2">
        <svg className="w-12 h-12" viewBox="0 0 24 24" fill="none">
          <rect
            width="24"
            height="24"
            rx="4"
            fill="#00C3F7"
            fillOpacity="0.1"
          />
          <path d="M8 7h3v10H8V7zm5 0h3v10h-3V7z" fill="#00C3F7" />
        </svg>
        <span className="text-sm text-gray-400 font-medium">Paystack</span>
      </div>
      <div className="flex items-center gap-2">
        <svg className="w-12 h-12" viewBox="0 0 24 24" fill="none">
          <rect
            width="24"
            height="24"
            rx="4"
            fill="#F5A623"
            fillOpacity="0.1"
          />
          <path d="M12 7l4 5-4 5-4-5 4-5z" fill="#F5A623" />
        </svg>
        <span className="text-sm text-gray-400 font-medium">Flutterwave</span>
      </div>
      <div className="flex items-center gap-2">
        <svg className="w-12 h-12" viewBox="0 0 24 24" fill="none">
          <rect
            width="24"
            height="24"
            rx="4"
            fill="#10B981"
            fillOpacity="0.1"
          />
          <path
            d="M12 6l6 4v6H6v-6l6-4zm0 2l-4 2.7V15h8v-4.3L12 8z"
            fill="#10B981"
          />
        </svg>
        <span className="text-sm text-gray-400 font-medium">Bank Transfer</span>
      </div>
      <div className="flex items-center gap-2">
        <svg className="w-12 h-12" viewBox="0 0 24 24" fill="none">
          <rect
            width="24"
            height="24"
            rx="4"
            fill="#8B5CF6"
            fillOpacity="0.1"
          />
          <rect
            x="8"
            y="6"
            width="8"
            height="12"
            rx="1"
            fill="none"
            stroke="#8B5CF6"
            strokeWidth="1.5"
          />
          <circle cx="12" cy="15" r="0.5" fill="#8B5CF6" />
        </svg>
        <span className="text-sm text-gray-400 font-medium">Mobile Money</span>
      </div>
    </div>
  );
}
