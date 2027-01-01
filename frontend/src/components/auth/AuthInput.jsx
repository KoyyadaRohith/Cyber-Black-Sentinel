import React from 'react';

export default function AuthInput({
  id,
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  icon: Icon,
  error,
  autoComplete,
  required = false,
  disabled = false,
  rightSlot = null,
}) {
  return (
    <div>
      {label && (
        <label
          htmlFor={id}
          className="mb-1.5 block text-xs font-semibold tracking-wide text-[#0b1736] sm:text-[13px] dark:text-slate-200"
        >
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#087BFF]/75 dark:text-[#43D9F5]/80"
          />
        )}
        <input
          id={id}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          className={`w-full rounded-xl border bg-white/85 py-2.5 text-sm text-[#0b1736] placeholder-slate-400 transition duration-200 outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#071329]/85 dark:text-white dark:placeholder-slate-400/80 ${
            Icon ? 'pl-10' : 'pl-3.5'
          } ${rightSlot ? 'pr-10' : 'pr-3.5'} ${
            error
              ? 'border-red-400 focus:border-red-500 focus:ring-red-500/25 dark:border-red-500/70'
              : 'border-blue-200/90 focus:border-[#087BFF] focus:ring-[#087BFF]/20 dark:border-[#087BFF]/35 dark:focus:border-[#43D9F5] dark:focus:ring-[#43D9F5]/20'
          }`}
        />
        {rightSlot && (
          <div className="absolute top-1/2 right-2.5 -translate-y-1/2">{rightSlot}</div>
        )}
      </div>
      {error && (
        <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
