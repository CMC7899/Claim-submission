import React from 'react'

interface BadgeProps {
  status: string
  size?: 'sm' | 'md'
}

const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-700 border border-amber-200',
  approved: 'bg-emerald-100 text-emerald-700 border border-emerald-200',
  rejected: 'bg-red-100 text-red-700 border border-red-200',
  resubmitted: 'bg-blue-100 text-blue-700 border border-blue-200',
  completed: 'bg-gray-100 text-gray-600 border border-gray-200',
  submitted: 'bg-purple-100 text-purple-700 border border-purple-200',
}

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  resubmitted: 'Resubmitted',
  completed: 'Completed',
  submitted: 'Submitted',
}

export function StatusBadge({ status, size = 'sm' }: BadgeProps) {
  const style = STATUS_STYLES[status] || 'bg-gray-100 text-gray-600'
  const label = STATUS_LABELS[status] || status
  const sizeClass = size === 'sm' ? 'text-xs px-2 py-0.5' : 'text-sm px-3 py-1'

  return (
    <span className={`inline-flex items-center rounded-full font-medium ${style} ${sizeClass}`}>
      {status === 'pending' && <span className="w-1.5 h-1.5 bg-amber-500 rounded-full mr-1.5 animate-pulse" />}
      {status === 'approved' && <i className="fas fa-check mr-1 text-xs" />}
      {status === 'rejected' && <i className="fas fa-times mr-1 text-xs" />}
      {status === 'resubmitted' && <i className="fas fa-redo mr-1 text-xs" />}
      {label}
    </span>
  )
}

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  color?: string
}

export function LoadingSpinner({ size = 'md', color = 'text-blue-600' }: LoadingSpinnerProps) {
  const sizeClass = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-10 h-10' : 'w-6 h-6'
  return (
    <div className={`${sizeClass} ${color} animate-spin`} style={{ animation: 'spin 0.8s linear infinite' }}>
      <svg viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
      </svg>
    </div>
  )
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'success' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  icon?: string
  fullWidth?: boolean
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  fullWidth = false,
  className = '',
  disabled,
  ...props
}: ButtonProps) {
  const variantClass = {
    primary: 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm',
    secondary: 'bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 shadow-sm',
    danger: 'bg-red-600 hover:bg-red-700 text-white shadow-sm',
    success: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm',
    ghost: 'bg-transparent hover:bg-gray-100 text-gray-600',
  }[variant]

  const sizeClass = {
    sm: 'text-sm px-3 py-1.5 rounded-lg',
    md: 'text-sm px-4 py-2.5 rounded-xl',
    lg: 'text-base px-5 py-3 rounded-xl',
  }[size]

  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-medium transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${variantClass} ${sizeClass} ${fullWidth ? 'w-full' : ''} ${className}`}
    >
      {loading ? <LoadingSpinner size="sm" color="text-current" /> : icon ? <i className={`${icon} text-sm`} /> : null}
      {children}
    </button>
  )
}

interface CardProps {
  children: ReactNode
  className?: string
  onClick?: () => void
  padding?: 'none' | 'sm' | 'md'
}

interface ReactNode {
  children?: React.ReactNode
}

export function Card({ children, className = '', onClick, padding = 'md' }: { children: React.ReactNode; className?: string; onClick?: () => void; padding?: 'none' | 'sm' | 'md' }) {
  const paddingClass = { none: '', sm: 'p-3', md: 'p-4' }[padding]
  return (
    <div
      className={`bg-white rounded-2xl shadow-sm border border-gray-100 ${paddingClass} ${onClick ? 'cursor-pointer active:scale-[0.99] transition-transform' : ''} ${className}`}
      onClick={onClick}
    >
      {children}
    </div>
  )
}

export function BottomNav({ items }: { items: { icon: string; label: string; active: boolean; onClick: () => void; badge?: number }[] }) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 safe-bottom z-40">
      <div className="flex items-center justify-around px-2 pt-2 pb-1">
        {items.map((item) => (
          <button
            key={item.label}
            onClick={item.onClick}
            className={`flex flex-col items-center gap-0.5 px-4 py-1 rounded-xl transition-colors relative ${item.active ? 'text-blue-600' : 'text-gray-400'}`}
          >
            <div className="relative">
              <i className={`${item.icon} text-xl`} />
              {item.badge && item.badge > 0 ? (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs w-4 h-4 rounded-full flex items-center justify-center font-bold">
                  {item.badge > 9 ? '9+' : item.badge}
                </span>
              ) : null}
            </div>
            <span className={`text-xs font-medium ${item.active ? 'text-blue-600' : 'text-gray-400'}`}>{item.label}</span>
          </button>
        ))}
      </div>
    </nav>
  )
}

export function TopBar({ title, onBack, rightAction }: { title: string; onBack?: () => void; rightAction?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 bg-white border-b border-gray-200 px-4 h-14 flex items-center justify-between">
      <div className="flex items-center gap-3 min-w-0">
        {onBack && (
          <button onClick={onBack} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors flex-shrink-0">
            <i className="fas fa-arrow-left text-gray-600" />
          </button>
        )}
        <h1 className="font-semibold text-gray-800 text-base truncate">{title}</h1>
      </div>
      {rightAction && <div className="flex-shrink-0">{rightAction}</div>}
    </header>
  )
}

export function EmptyState({ icon, title, description, action }: { icon: string; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
        <i className={`${icon} text-2xl text-gray-400`} />
      </div>
      <h3 className="text-base font-semibold text-gray-700 mb-1">{title}</h3>
      {description && <p className="text-sm text-gray-400 mb-4">{description}</p>}
      {action}
    </div>
  )
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div
        className="relative w-full max-w-lg bg-white rounded-t-3xl max-h-[90vh] overflow-y-auto animate-slide-up"
        onClick={e => e.stopPropagation()}
      >
        {title && (
          <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-gray-100">
            <h2 className="font-semibold text-gray-800 text-base">{title}</h2>
            <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100">
              <i className="fas fa-times text-gray-500" />
            </button>
          </div>
        )}
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  )
}

export function Toast({ message, type = 'info', onClose }: { message: string; type?: 'success' | 'error' | 'info' | 'warning'; onClose: () => void }) {
  const styles = {
    success: 'bg-emerald-600',
    error: 'bg-red-600',
    info: 'bg-blue-600',
    warning: 'bg-amber-500',
  }
  const icons = {
    success: 'fas fa-check-circle',
    error: 'fas fa-exclamation-circle',
    info: 'fas fa-info-circle',
    warning: 'fas fa-exclamation-triangle',
  }

  return (
    <div className={`fixed top-4 left-4 right-4 z-50 ${styles[type]} text-white px-4 py-3 rounded-2xl shadow-lg flex items-center gap-3 animate-fade-in max-w-sm mx-auto`}>
      <i className={`${icons[type]} text-lg flex-shrink-0`} />
      <span className="text-sm font-medium flex-1">{message}</span>
      <button onClick={onClose} className="flex-shrink-0">
        <i className="fas fa-times text-white/80" />
      </button>
    </div>
  )
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

export function formatDateTime(dateStr: string): string {
  return new Date(dateStr).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
