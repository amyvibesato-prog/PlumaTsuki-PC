import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Database,
  GitBranch,
  Layers,
  Shield,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n';

interface OnboardingGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const OnboardingGuideModal: React.FC<OnboardingGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { t } = useI18n();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    setStep(0);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const steps = [
    {
      icon: Shield,
      title: t('onboarding.step1Title'),
      body: t('onboarding.step1Desc'),
    },
    {
      icon: Layers,
      title: t('onboarding.step2Title'),
      body: t('onboarding.step2Desc'),
    },
    {
      icon: GitBranch,
      title: t('onboarding.step3Title'),
      body: t('onboarding.step3Desc'),
    },
    {
      icon: Database,
      title: t('onboarding.step4Title'),
      body: t('onboarding.step4Desc'),
    },
  ];

  const current = steps[step];
  const Icon = current.icon;
  const isLast = step === steps.length - 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{
        backgroundColor: 'var(--pt-overlay)',
        backdropFilter: 'blur(2px)',
      }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-[6px] border shadow-2xl"
        style={{
          backgroundColor: 'var(--pt-surface)',
          borderColor: 'var(--pt-border)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--pt-border)' }}
        >
          <span
            className="font-mono-tech text-xs font-semibold"
            style={{ color: 'var(--pt-accent)' }}
          >
            PlumaTsuki PC • {step + 1} / {steps.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] p-1 hover:bg-white/5"
            style={{ color: 'var(--pt-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6 text-center">
          <div
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-[6px] border"
            style={{
              backgroundColor: 'var(--pt-accent-soft)',
              borderColor: 'var(--pt-accent-border)',
            }}
          >
            <Icon className="h-7 w-7" style={{ color: 'var(--pt-accent)' }} />
          </div>

          <h2
            className="text-lg font-bold"
            style={{ color: 'var(--pt-text)' }}
          >
            {current.title}
          </h2>
          <p
            className="mx-auto max-w-md text-xs leading-relaxed"
            style={{ color: 'var(--pt-muted)' }}
          >
            {current.body}
          </p>

          <div className="flex items-center justify-center gap-2 pt-2">
            {steps.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setStep(idx)}
                className="h-2 rounded-full transition-all"
                style={{
                  width: idx === step ? 24 : 8,
                  backgroundColor:
                    idx === step ? 'var(--pt-accent)' : 'var(--pt-border)',
                }}
              />
            ))}
          </div>
        </div>

        <div
          className="flex items-center justify-between border-t px-5 py-3.5"
          style={{ borderColor: 'var(--pt-border)' }}
        >
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="inline-flex items-center gap-1 rounded-[4px] border px-3.5 py-1.5 text-xs font-medium disabled:opacity-40"
            style={{
              borderColor: 'var(--pt-border)',
              color: 'var(--pt-text)',
            }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('onboarding.prevBtn')}
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-[4px] px-4 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
              }}
            >
              <Check className="h-3.5 w-3.5" />
              {t('onboarding.startBtn')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(steps.length - 1, s + 1))}
              className="inline-flex items-center gap-1 rounded-[4px] px-4 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--pt-accent)',
                color: 'var(--pt-accent-text)',
              }}
            >
              {t('onboarding.nextBtn')}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
