import React, { useState, useRef } from 'react';
import Button from './Button.jsx';

export default function UploadDropzone({
  file,
  onFileSelect,
  onClear,
  accept = '.png,.jpg,.jpeg',
  maxSizeBytes = 5 * 1024 * 1024, // 5 MB per contract
  disabled = false,
  error,
  label = 'Select or drag your ID document photo',
  sublabel = 'PNG or JPG up to 5 MB. Synthetic document only.'
}) {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef(null);

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!disabled) setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const validateAndPass = (selectedFile) => {
    if (!selectedFile) return;
    if (selectedFile.size > maxSizeBytes) {
      if (onFileSelect) onFileSelect(null, `File is too large (${(selectedFile.size / (1024 * 1024)).toFixed(1)} MB). Maximum allowed is 5 MB.`);
      return;
    }
    const ext = selectedFile.name.split('.').pop().toLowerCase();
    if (!['png', 'jpg', 'jpeg'].includes(ext)) {
      if (onFileSelect) onFileSelect(null, `Invalid file type (.${ext}). Only PNG and JPG are accepted.`);
      return;
    }
    if (onFileSelect) onFileSelect(selectedFile, null);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    if (disabled) return;
    const droppedFile = e.dataTransfer?.files?.[0];
    validateAndPass(droppedFile);
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files?.[0];
    validateAndPass(selectedFile);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}>
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        onChange={handleFileChange}
        style={{ display: 'none' }}
        disabled={disabled}
      />

      {!file ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => !disabled && fileInputRef.current?.click()}
          style={{
            border: `2px dashed ${error ? 'var(--color-danger)' : isDragOver ? 'var(--color-primary)' : 'var(--color-border-strong)'}`,
            backgroundColor: isDragOver ? 'var(--color-primary-light)' : 'var(--color-surface)',
            borderRadius: 'var(--radius-lg)',
            padding: 'var(--space-8) var(--space-4)',
            textAlign: 'center',
            cursor: disabled ? 'not-allowed' : 'pointer',
            transition: 'all var(--transition-fast)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '12px'
          }}
        >
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '50%',
              backgroundColor: 'var(--color-primary-light)',
              color: 'var(--color-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
          </div>

          <div>
            <div style={{ fontWeight: 600, color: 'var(--color-text-main)', fontSize: 'var(--font-size-base)' }}>
              {label}
            </div>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: '4px' }}>
              {sublabel}
            </div>
          </div>

          <Button variant="secondary" size="sm" type="button" disabled={disabled}>
            Browse Computer
          </Button>
        </div>
      ) : (
        <div
          style={{
            border: '1px solid var(--color-border-strong)',
            borderRadius: 'var(--radius-lg)',
            padding: 'var(--space-4)',
            backgroundColor: 'var(--color-surface)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px'
          }}
        >
          {/* File Thumbnail Preview */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            {file.type?.startsWith('image/') ? (
              <img
                src={URL.createObjectURL(file)}
                alt="Upload preview"
                style={{
                  width: '56px',
                  height: '40px',
                  objectFit: 'cover',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-border)'
                }}
              />
            ) : (
              <div
                style={{
                  width: '56px',
                  height: '40px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--color-surface-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--color-text-muted)'
                }}
              >
                📄
              </div>
            )}

            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 600,
                  fontSize: 'var(--font-size-sm)',
                  color: 'var(--color-text-main)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
                title={file.name}
              >
                {file.name}
              </div>
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                {(file.size / 1024).toFixed(1)} KB &bull; Ready to upload
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled}
            >
              Replace
            </Button>
            {onClear && (
              <Button
                variant="ghost"
                size="sm"
                type="button"
                onClick={onClear}
                disabled={disabled}
              >
                Remove
              </Button>
            )}
          </div>
        </div>
      )}

      {error && (
        <span
          role="alert"
          style={{
            fontSize: 'var(--font-size-xs)',
            color: 'var(--color-danger)',
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            gap: '4px'
          }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          {error}
        </span>
      )}
    </div>
  );
}
