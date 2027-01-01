import React from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';

export default function AuthButton({
  children,
  type = 'submit',
  loading = false,
  disabled = false,
  showArrow = true,
  onClick,
  className = '',
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      className={`cbs-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-65 ${className}`}
    >
      {loading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Processing...</span>
        </>
      ) : (
        <>
          <span>{children}</span>
          {showArrow && <ArrowRight className="h-4 w-4" />}
        </>
      )}
    </button>
  );
}
