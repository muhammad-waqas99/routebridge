'use client'

import { useEffect, useId, useRef, useState } from 'react'

import { AppIcon } from '@/components/layout/app-icon'

export type CustomSelectOption = {
  value: string
  label: string
}

type CustomSelectProps = {
  id?: string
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
  const menuId = `${selectId}-menu`
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [internalValue, setInternalValue] = useState(defaultValue)
  const [open, setOpen] = useState(false)

  const selectedValue = value ?? internalValue
  const selectedOption = options.find((option) => option.value === selectedValue)
  const selectedIndex = options.findIndex((option) => option.value === selectedValue)

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (!open) return
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
        buttonRef.current?.focus()
        return
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        const direction = event.key === 'ArrowDown' ? 1 : -1
        const nextIndex = selectedIndex < 0
          ? direction > 0 ? 0 : options.length - 1
          : (selectedIndex + direction + options.length) % options.length
        const nextOption = options[nextIndex]
        if (nextOption) {
          if (value === undefined) setInternalValue(nextOption.value)
          onValueChange?.(nextOption.value)
        }
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [onValueChange, open, options, selectedIndex, value])

  function selectValue(nextValue: string) {
    if (value === undefined) setInternalValue(nextValue)
    onValueChange?.(nextValue)
    setOpen(false)
    buttonRef.current?.focus()
  }

  return (
    <div className="custom-select" ref={rootRef}>
      <input name={name} required={required} type="hidden" value={selectedValue} />
      <button
        aria-controls={menuId}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={selectedOption?.label ?? placeholder}
        className={`select custom-select-trigger ${className}`.trim()}
        disabled={disabled}
        id={selectId}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            setOpen(true)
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
