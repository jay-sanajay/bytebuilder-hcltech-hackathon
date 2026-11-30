import React from 'react';
import TextField from './TextField.jsx';

export default function DateField({
  id,
  name,
  label = 'Date of Birth',
  value,
  onChange,
  error,
  helperText = 'Format: YYYY-MM-DD (must be a past date, age 18–65)',
  required = true,
  disabled = false,
  ...props
}) {
  return (
    <TextField
      id={id || name}
      name={name}
      type="date"
      label={label}
      value={value}
      onChange={onChange}
      error={error}
      helperText={helperText}
      required={required}
      disabled={disabled}
      max={new Date().toISOString().split('T')[0]}
      {...props}
    />
  );
}
