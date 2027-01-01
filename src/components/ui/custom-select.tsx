'use client'

import { useEffect, useId, useRef, useState } from 'react'

import { AppIcon } from '@/components/layout/app-icon'

export type CustomSelectOption = {
  value: string
  label: string
}

type CustomSelectProps = {
  id?: string
  label?: string
  name: string
  options: CustomSelectOption[]
  value?: string
  defaultValue?: string
  placeholder?: string
  className?: string
  required?: boolean
  disabled?: boolean
  onValueChange?: (value: string) => void
}

export function CustomSelect({
  id,
  label,
  name,
  options,
  value,
  defaultValue = '',
  placeholder = 'Select an option',
  className = '',
  required = false,
  disabled = false,
  onValueChange,
}: CustomSelectProps) {
  const generatedId = useId()
  const selectId = id ?? generatedId
  const menuId = `${selectId}-${generatedId}-menu`
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [internalValue, setInternalValue] = useState(defaultValue)
  const [above, setAbove] = useState(false)
  const [open, setOpen] = useState(false)

  const selectedValue = value ?? internalValue
  const selectedOption = options.find((option) => option.value === selectedValue)
  const selectedIndex = options.findIndex((option) => option.value === selectedValue)

  useEffect(() => {
    if (!open) return
    const root = rootRef.current
    function closeOutside(event: PointerEvent) {
      if (!root?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open])

  useEffect(() => {
    const form = buttonRef.current?.form
    function reset() {
      if (value === undefined) setInternalValue(defaultValue)
      setOpen(false)
    }
    form?.addEventListener('reset', reset)
    return () => form?.removeEventListener('reset', reset)
  }, [defaultValue, value])

  const openingIndex = useRef(0)

  function showOptions(index: number) {
    const bounds = buttonRef.current?.getBoundingClientRect()
    setAbove(
      Boolean(
        bounds &&
        window.innerHeight - bounds.bottom < Math.min(290, options.length * 46 + 24) &&
        bounds.top > window.innerHeight - bounds.bottom,
      ),
    )
    openingIndex.current = index
    setOpen(true)
  }

  useEffect(() => {
    if (open)
      rootRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]')[openingIndex.current]?.focus()
  }, [open])

  function selectValue(nextValue: string) {
    if (value === undefined) setInternalValue(nextValue)
    onValueChange?.(nextValue)
    setOpen(false)
    buttonRef.current?.focus()
  }

  return (
    <div
      className="custom-select"
      data-above={above}
      ref={rootRef}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(event) => {
        if (!open) return
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          setOpen(false)
          buttonRef.current?.focus()
          return
        }
        const items = event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="option"]')
        if (!items.length) return
        const index = Array.from(items).findIndex((item) => item === document.activeElement)
        const positions: Record<string, number> = {
          ArrowDown: (index + 1) % items.length,
          ArrowUp: (index - 1 + items.length) % items.length,
          Home: 0,
          End: items.length - 1,
        }
        if (event.key.length === 1 && /[a-z0-9]/i.test(event.key)) {
          const ordered = [...Array.from(items).slice(index + 1), ...Array.from(items).slice(0, index + 1)]
          ordered
            .find((item) => item.textContent.trim().toLowerCase().startsWith(event.key.toLowerCase()))
            ?.focus()
        }
        if (Object.hasOwn(positions, event.key)) {
          event.preventDefault()
          items[positions[event.key]].focus()
        }
      }}
    >
      <input name={name} required={required} type="hidden" value={selectedValue} />
      <button
        aria-controls={open ? menuId : undefined}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={
          label
            ? label + ', ' + (selectedOption?.label ?? placeholder)
            : (selectedOption?.label ?? placeholder)
        }
        className={`select custom-select-trigger ${className}`.trim()}
        disabled={disabled}
        id={selectId}
        onClick={() => (open ? setOpen(false) : showOptions(Math.max(0, selectedIndex)))}
        onKeyDown={(event) => {
          if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            event.preventDefault()
            showOptions(
              selectedIndex >= 0 ? selectedIndex : event.key === 'ArrowDown' ? 0 : options.length - 1,
            )
          }
        }}
        ref={buttonRef}
        type="button"
      >
        <span className={!selectedOption ? 'custom-select-placeholder' : undefined}>
          {selectedOption?.label ?? placeholder}
        </span>
        <AppIcon name="chevronDown" size={15} />
      </button>
      {open ? (
        <div className="custom-select-menu" id={menuId} role="listbox" aria-label={name}>
          {options.map((option) => (
            <button
              aria-selected={option.value === selectedValue}
              className={`custom-select-option ${option.value === selectedValue ? 'selected' : ''}`}
              key={option.value}
              onClick={() => selectValue(option.value)}
              role="option"
              tabIndex={-1}
              type="button"
            >
              <span>{option.label}</span>
              {option.value === selectedValue ? <AppIcon name="check" size={14} /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
