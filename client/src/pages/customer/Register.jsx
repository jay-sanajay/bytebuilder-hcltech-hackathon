import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AppLayout from '../../components/layout/AppLayout.jsx';
import Stepper from '../../components/ui/Stepper.jsx';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../components/ui/Card.jsx';
import TextField from '../../components/ui/TextField.jsx';
import DateField from '../../components/ui/DateField.jsx';
import Button from '../../components/ui/Button.jsx';
import Alert from '../../components/ui/Alert.jsx';
import SimulatedTag from '../../components/ui/SimulatedTag.jsx';
import { api, ApiError } from '../../api/client.js';

const DEMO_PERSONAS = {
  priya: {
    fullName: 'Priya Raghavan',
    dateOfBirth: '1992-03-14', // matches data/synthetic/docs/01-clear-priya.png
    mobile: '9876543210',
    email: 'priya.raghavan@example.com',
    planType: 'Comprehensive Health Shield',
    sumInsured: '1000000'
  },
  arjun: {
    fullName: 'Arjun Malhotra',
    dateOfBirth: '1988-11-20', // card 03 shows a different DOB on purpose
    mobile: '9123456780',
    email: 'arjun.malhotra@example.com',
    planType: 'Family Floater Health Plan',
    sumInsured: '1500000'
  },
  meera: {
    fullName: 'Meera Joshi',
    dateOfBirth: '1995-07-21', // matches data/synthetic/scenarios.json (card 05 is blurred)
    mobile: '9988776655',
    email: 'meera.joshi@example.com',
    planType: 'Comprehensive Health Shield',
    sumInsured: '500000'
  }
};

export default function Register() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [form, setForm] = useState({
    fullName: '',
    dateOfBirth: '',
    mobile: '',
    email: '',
    planType: 'Comprehensive Health Shield',
    sumInsured: '1000000'
  });

  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // Auto-fill if demo parameter is present
  useEffect(() => {
    const demo = searchParams.get('demo');
    if (demo && DEMO_PERSONAS[demo]) {
      setForm(DEMO_PERSONAS[demo]);
      setErrors({});
    }
  }, [searchParams]);

  const loadPersona = (key) => {
    if (DEMO_PERSONAS[key]) {
      setForm(DEMO_PERSONAS[key]);
      setErrors({});
      setApiError(null);
    }
  };

  const validate = () => {
    const newErrors = {};

    // Full Name
    const trimmedName = form.fullName.trim();
    if (!trimmedName || trimmedName.length < 2) {
      newErrors.fullName = 'Please enter your full name (at least 2 letters)';
    } else if (trimmedName.length > 100) {
      newErrors.fullName = 'Full name must be under 100 characters';
    } else if (!/^[\p{L}\p{M} .'-]+$/u.test(trimmedName)) {
      newErrors.fullName = 'Use letters, spaces, apostrophes, dots or hyphens only';
    }

    // Date of Birth
    if (!form.dateOfBirth) {
      newErrors.dateOfBirth = 'Date of birth is required';
    } else {
      const d = new Date(`${form.dateOfBirth}T00:00:00Z`);
      const now = new Date();
      if (Number.isNaN(d.getTime())) {
        newErrors.dateOfBirth = 'Enter a valid date in YYYY-MM-DD format';
      } else if (d >= now) {
        newErrors.dateOfBirth = 'Date of birth must be in the past';
      } else {
        const age = (now.getTime() - d.getTime()) / (365.25 * 24 * 60 * 60 * 1000);
        if (age < 18 || age > 65) {
          newErrors.dateOfBirth = 'Applicant age must be between 18 and 65 years';
        }
      }
    }

    // Mobile Number
    const trimmedMobile = form.mobile.trim();
    if (!/^[6-9]\d{9}$/.test(trimmedMobile)) {
      newErrors.mobile = 'Enter a valid 10-digit Indian mobile number starting with 6–9';
    }

    // Email Address
    const trimmedEmail = form.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      newErrors.email = 'Enter a valid email address';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError(null);

    if (!validate()) return;

    setIsLoading(true);
    try {
      // Contract payload: fullName, dateOfBirth, mobile, email
      const payload = {
        fullName: form.fullName.trim(),
        dateOfBirth: form.dateOfBirth,
        mobile: form.mobile.trim(),
        email: form.email.trim().toLowerCase()
      };

      const response = await api.createApplication(payload);
      const applicationId = response?.application?.id;

      if (applicationId) {
        // Save local health insurance preference for customer summary
        try {
          sessionStorage.setItem(`swasthya_plan_${applicationId}`, JSON.stringify({
            planType: form.planType,
            sumInsured: form.sumInsured
          }));
        } catch {
          // sessionStorage fallback
        }

        // Navigate to Step 2: Consent
        navigate(`/apply/${applicationId}/consent`);
      } else {
        throw new Error('Application ID was not returned by the server.');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setApiError(err.message || 'Validation error from the server. Please check your inputs.');
        if (err.details && typeof err.details === 'object') {
          setErrors((prev) => ({ ...prev, ...err.details }));
        }
      } else {
        setApiError(err.message || 'Cannot submit application. Please check your network and try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AppLayout>
      <Stepper currentStep={1} />

      {/* Quick Demo Persona Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
          padding: 'var(--space-3) var(--space-4)',
          backgroundColor: 'var(--color-surface-subtle)',
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--color-border)',
          marginBottom: 'var(--space-6)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <SimulatedTag text="DEMO SHORTCUTS" />
          <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
            Quick fill synthetic test personas:
          </span>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => loadPersona('priya')}
            style={{
              fontSize: '11px',
              padding: '3px 8px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--color-border-strong)',
              backgroundColor: '#ffffff',
              cursor: 'pointer',
              fontWeight: 500
            }}
          >
            Priya Raghavan (Happy)
          </button>
          <button
            type="button"
            onClick={() => loadPersona('arjun')}
            style={{
              fontSize: '11px',
              padding: '3px 8px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--color-border-strong)',
              backgroundColor: '#ffffff',
              cursor: 'pointer',
              fontWeight: 500
            }}
          >
            Arjun Malhotra (Mismatch)
          </button>
          <button
            type="button"
            onClick={() => loadPersona('meera')}
            style={{
              fontSize: '11px',
              padding: '3px 8px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--color-border-strong)',
              backgroundColor: '#ffffff',
              cursor: 'pointer',
              fontWeight: 500
            }}
          >
            Meera Joshi (Unreadable)
          </button>
        </div>
      </div>

      {apiError && (
        <Alert tone="danger" title="Registration Failed" style={{ marginBottom: 'var(--space-6)' }}>
          {apiError}
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <Card>
          <CardHeader>
            <CardTitle>Health Insurance Applicant Registration</CardTitle>
            <CardDescription>
              Step 1 of 4: Enter your personal details and select health insurance plan options.
            </CardDescription>
          </CardHeader>

          <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
            {/* Full Name */}
            <TextField
              id="fullName"
              name="fullName"
              label="Full Legal Name"
              value={form.fullName}
              onChange={handleChange}
              placeholder="e.g. Priya Raghavan"
              required
              error={errors.fullName}
              helperText="As it appears on your synthetic identity card"
            />

            {/* Date of Birth & Mobile (2-column on desktop) */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: 'var(--space-4)'
              }}
            >
              <DateField
                id="dateOfBirth"
                name="dateOfBirth"
                label="Date of Birth"
                value={form.dateOfBirth}
                onChange={handleChange}
                required
                error={errors.dateOfBirth}
                helperText="Format: YYYY-MM-DD (Age 18–65)"
              />

              <TextField
                id="mobile"
                name="mobile"
                type="tel"
                label="Mobile Number"
                value={form.mobile}
                onChange={handleChange}
                placeholder="10-digit mobile number"
                maxLength={10}
                required
                error={errors.mobile}
                helperText="Indian mobile starting with 6, 7, 8, or 9"
              />
            </div>

            {/* Email Address */}
            <TextField
              id="email"
              name="email"
              type="email"
              label="Email Address"
              value={form.email}
              onChange={handleChange}
              placeholder="name@example.com"
              required
              error={errors.email}
              helperText="Policy schedule and KYC updates will be sent here"
            />

            {/* Health Insurance Plan Selection */}
            <div
              style={{
                marginTop: 'var(--space-2)',
                padding: 'var(--space-4)',
                backgroundColor: 'var(--color-primary-light)',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-primary-tint)'
              }}
            >
              <div
                style={{
                  fontSize: 'var(--font-size-sm)',
                  fontWeight: 600,
                  color: 'var(--color-primary-dark)',
                  marginBottom: 'var(--space-3)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <span>🛡️</span> Selected Health Insurance Plan
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: 'var(--space-4)'
                }}
              >
                <div>
                  <label
                    htmlFor="planType"
                    style={{ fontSize: 'var(--font-size-xs)', fontWeight: 600, color: 'var(--color-text-main)' }}
                  >
                    Policy Plan
                  </label>
                  <select
                    id="planType"
                    name="planType"
                    value={form.planType}
                    onChange={handleChange}
                    style={{
                      width: '100%',
                      marginTop: '4px',
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--color-border-strong)',
                      backgroundColor: '#ffffff',
                      fontSize: 'var(--font-size-sm)'
                    }}
                  >
                    <option value="Comprehensive Health Shield">Comprehensive Health Shield (Individual)</option>
                    <option value="Family Floater Health Plan">Family Floater Health Plan</option>
                    <option value="Critical Illness & Accident Cover">Critical Illness & Accident Cover</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="sumInsured"
                    style={{ fontSize: 'var(--font-size-xs)', fontWeight: 600, color: 'var(--color-text-main)' }}
                  >
                    Sum Insured Cover
                  </label>
                  <select
                    id="sumInsured"
                    name="sumInsured"
                    value={form.sumInsured}
                    onChange={handleChange}
                    style={{
                      width: '100%',
                      marginTop: '4px',
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--color-border-strong)',
                      backgroundColor: '#ffffff',
                      fontSize: 'var(--font-size-sm)'
                    }}
                  >
                    <option value="500000">₹5,00,000 (Basic)</option>
                    <option value="1000000">₹10,00,000 (Recommended)</option>
                    <option value="2500000">₹25,00,000 (Premium)</option>
                  </select>
                </div>
              </div>
            </div>
          </CardContent>

          <CardFooter>
            <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
              Synthetic identity data will be used for verification.
            </span>
            <Button type="submit" variant="primary" size="md" isLoading={isLoading}>
              Proceed to Consent &rarr;
            </Button>
          </CardFooter>
        </Card>
      </form>
    </AppLayout>
  );
}
