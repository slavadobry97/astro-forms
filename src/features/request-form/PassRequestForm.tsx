import {useCallback, useEffect, useRef, useState, type FormEvent} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {FormLayout} from '@astryxdesign/core/FormLayout';
import {HStack} from '@astryxdesign/core/HStack';
import {Link} from '@astryxdesign/core/Link';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {Section} from '@astryxdesign/core/Section';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {SelectableCard} from '@astryxdesign/core/SelectableCard';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {VStack} from '@astryxdesign/core/VStack';
import {
  COURSES,
  PASS_REASONS,
  PROGRAMS,
  STUDY_FORMS,
  UNIVERSITY_INFO,
  type PassReason,
} from '../../config/university';
import {
  ApiError,
  fetchHealth,
  solvePowChallenge,
  submitPassRequest,
} from '../../shared/api/passApi';
import {
  clearPendingRequestId,
  getOrCreatePendingRequestId,
  saveActivePass,
} from '../../shared/storage/passStorage';
import type {
  IssuedPass,
  PassRequestFormValues,
} from '../../shared/types/pass';
import {PrivacyConsentDialog} from './PrivacyConsentDialog';
import {
  collapseSpaces,
  validatePassRequest,
  type FormFieldErrors,
} from './validatePassRequest';

const styles = stylex.create({
  honeypot: {
    position: 'absolute',
    left: '-9999px',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    opacity: 0,
    pointerEvents: 'none',
  },
  fullWidth: {
    width: '100%',
    minWidth: 0,
    maxWidth: '100%',
  },
});

const INITIAL_VALUES: PassRequestFormValues = {
  fullName: '',
  course: '',
  program: '',
  studyForm: '',
  phone: '',
  email: '',
  reason: '',
  reasonOther: '',
  consentAccepted: false,
  website: '',
};

interface PassRequestFormProps {
  existingPass: IssuedPass | null;
  onOpenExistingPass: () => void;
  onPassIssued: (pass: IssuedPass, deduplicated: boolean) => void;
}

export function PassRequestForm({
  existingPass,
  onOpenExistingPass,
  onPassIssued,
}: PassRequestFormProps) {
  const showToast = useToast();
  const [values, setValues] = useState<PassRequestFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<FormFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);

  const formTokenRef = useRef<string>('');
  const powConfigRef = useRef<{required: boolean; difficulty: number}>({
    required: false,
    difficulty: 16,
  });

  const refreshHealthToken = useCallback(async () => {
    try {
      const health = await fetchHealth();
      formTokenRef.current = health.formToken;
      powConfigRef.current = {
        required: health.powRequired,
        difficulty: health.powDifficulty,
      };
    } catch {
      // Offline or transient error; retried on submit
    }
  }, []);

  useEffect(() => {
    void refreshHealthToken();
  }, [refreshHealthToken]);

  const setField = <K extends keyof PassRequestFormValues>(
    key: K,
    val: PassRequestFormValues[K],
  ) => {
    setValues(prev => ({...prev, [key]: val}));
    setErrors(prev => {
      if (!prev[key]) return prev;
      const next = {...prev};
      delete next[key];
      return next;
    });
    if (submitError) {
      setSubmitError(null);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const normalized: PassRequestFormValues = {
      ...values,
      fullName: collapseSpaces(values.fullName),
      phone: collapseSpaces(values.phone),
      email: values.email.trim(),
      reasonOther: collapseSpaces(values.reasonOther),
    };
    setValues(normalized);

    const validationErrors = validatePassRequest(normalized);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      showToast({
        body: 'Проверьте выделенные поля формы',
        type: 'error',
      });
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      let token = formTokenRef.current;
      if (!token) {
        const health = await fetchHealth();
        token = health.formToken;
        formTokenRef.current = token;
        powConfigRef.current = {
          required: health.powRequired,
          difficulty: health.powDifficulty,
        };
      }

      let powNonce = '';
      if (powConfigRef.current.required) {
        powNonce = await solvePowChallenge(
          token,
          powConfigRef.current.difficulty,
        );
      }

      const clientRequestId = getOrCreatePendingRequestId();
      const response = await submitPassRequest({
        clientRequestId,
        values: normalized,
        formToken: token,
        powNonce,
      });

      clearPendingRequestId();
      saveActivePass(response.pass);
      showToast({
        body: response.deduplicated
          ? 'Найдена ваша действующая заявка на сегодня'
          : `Заявка № ${response.pass.id} оформлена`,
        type: 'info',
      });
      onPassIssued(response.pass, response.deduplicated);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fields) {
          setErrors(err.fields as FormFieldErrors);
        }
        if (err.refreshToken) {
          void refreshHealthToken();
        }
        setSubmitError(err.message);
        showToast({body: err.message, type: 'error'});
      } else {
        const fallback = 'Не удалось отправить заявку. Повторите попытку.';
        setSubmitError(fallback);
        showToast({body: fallback, type: 'error'});
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <VStack gap={4} width="100%" xstyle={styles.fullWidth}>
      {existingPass ? (
        <Banner
          status="info"
          title={`У вас уже оформлена заявка № ${existingPass.id}`}
          description={`Код для вахты: ${existingPass.verifyCode}. Вы можете сразу открыть экран подтверждения.`}
          endContent={
            <Button
              label="Открыть талон"
              variant="secondary"
              size="sm"
              onClick={onOpenExistingPass}
            />
          }
        />
      ) : null}

      <Banner
        status="info"
        title={UNIVERSITY_INFO.noticeTitle}
        description="Нажмите, чтобы прочитать правила оформления и сроки выдачи"
        collapsible={{defaultIsOpen: false}}>
        <Text type="supporting" color="secondary">
          {UNIVERSITY_INFO.noticeText}
        </Text>
      </Banner>

      {submitError ? (
        <Banner status="error" title="Ошибка отправки" description={submitError} />
      ) : null}

      <form onSubmit={handleSubmit} noValidate {...stylex.props(styles.fullWidth)}>
        <VStack gap={4} width="100%" xstyle={styles.fullWidth}>
          <Text type="supporting" color="secondary">
            * Все поля формы обязательны для заполнения
          </Text>

          {/* Honeypot field hidden from human users and assistive tech */}
          <Section
            padding={0}
            variant="transparent"
            xstyle={styles.honeypot}
            aria-hidden="true">
            <TextInput
              label="Website"
              htmlName="website"
              value={values.website}
              onChange={v => setField('website', v)}
              autoComplete="off"
            />
          </Section>

          <FormLayout
            direction="vertical"
            defaultOptionality="required"
            xstyle={styles.fullWidth}>
            <TextInput
              label="Фамилия, имя и отчество (при наличии)"
              placeholder="Например: Иванов Иван Иванович"
              description="Укажите как в студенческом билете или паспорте"
              value={values.fullName}
              onChange={v => setField('fullName', v)}
              autoComplete="name"
              width="100%"
              status={
                errors.fullName
                  ? {type: 'error', message: errors.fullName}
                  : undefined
              }
            />

            <VStack gap={1.5} width="100%">
              <Text type="body" weight="semibold">
                Курс
              </Text>
              <SegmentedControl
                label="Курс"
                layout="fill"
                value={values.course}
                onChange={v => setField('course', v)}>
                {COURSES.map(course => (
                  <SegmentedControlItem
                    key={course}
                    value={course}
                    label={`${course}`}
                  />
                ))}
              </SegmentedControl>
              {errors.course ? (
                <Banner status="error" title={errors.course} />
              ) : null}
            </VStack>

            <RadioList
              label="Направление подготовки"
              value={values.program}
              onChange={v => setField('program', v)}
              width="100%"
              status={
                errors.program
                  ? {type: 'error', message: errors.program}
                  : undefined
              }>
              {PROGRAMS.map(program => (
                <RadioListItem key={program} value={program} label={program} />
              ))}
            </RadioList>

            <RadioList
              label="Форма обучения"
              value={values.studyForm}
              onChange={v => setField('studyForm', v)}
              width="100%"
              status={
                errors.studyForm
                  ? {type: 'error', message: errors.studyForm}
                  : undefined
              }>
              {STUDY_FORMS.map(form => (
                <RadioListItem key={form} value={form} label={form} />
              ))}
            </RadioList>

            <TextInput
              label="Номер телефона для обратной связи"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+375 (29) 123-45-67"
              description="Например: +375(XX)XXX-XX-XX"
              value={values.phone}
              onChange={v => setField('phone', v)}
              width="100%"
              status={
                errors.phone
                  ? {type: 'error', message: errors.phone}
                  : undefined
              }
            />

            <TextInput
              label="Адрес электронной почты для обратной связи"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="student@example.com"
              value={values.email}
              onChange={v => setField('email', v)}
              width="100%"
              status={
                errors.email
                  ? {type: 'error', message: errors.email}
                  : undefined
              }
            />

            <VStack gap={2} width="100%">
              <Text type="body" weight="semibold">
                Причина, по которой вы оформляете заявку
              </Text>
              <VStack gap={2} width="100%">
                {PASS_REASONS.map(option => {
                  const selected = values.reason === option.value;
                  return (
                    <SelectableCard
                      key={option.value}
                      label={option.label}
                      isSelected={selected}
                      padding={3}
                      width="100%"
                      onChange={checked => {
                        if (checked) {
                          setField('reason', option.value as PassReason);
                        }
                      }}>
                      <VStack gap={0.5}>
                        <Text type="body" weight="semibold">
                          {option.label}
                        </Text>
                        <Text type="supporting" color="secondary">
                          {option.description}
                        </Text>
                      </VStack>
                    </SelectableCard>
                  );
                })}
              </VStack>
              {errors.reason ? (
                <Banner status="error" title={errors.reason} />
              ) : null}
            </VStack>

            {values.reason === 'other' ? (
              <TextInput
                label="Укажите причину (Другое)"
                placeholder="Опишите причину оформления пропуска"
                value={values.reasonOther}
                onChange={v => setField('reasonOther', v)}
                width="100%"
                status={
                  errors.reasonOther
                    ? {type: 'error', message: errors.reasonOther}
                    : undefined
                }
              />
            ) : null}

            <VStack gap={1} width="100%">
              <CheckboxInput
                label="Согласен(на) на обработку персональных данных (Закон РБ № 99-З)"
                value={values.consentAccepted}
                onChange={checked => setField('consentAccepted', checked)}
                width="100%"
                status={
                  errors.consentAccepted
                    ? {type: 'error', message: errors.consentAccepted}
                    : undefined
                }
              />
              <HStack gap={1} paddingInlineStart={6}>
                <Link
                  href="#privacy"
                  type="supporting"
                  onClick={ev => {
                    ev.preventDefault();
                    setIsPrivacyOpen(true);
                  }}>
                  Подробнее об условиях обработки персональных данных
                </Link>
              </HStack>
            </VStack>
          </FormLayout>

          <Button
            type="submit"
            label={isSubmitting ? 'Отправка заявки...' : 'Отправить заявку'}
            variant="primary"
            size="lg"
            width="100%"
            isLoading={isSubmitting}
          />
        </VStack>
      </form>

      <PrivacyConsentDialog
        isOpen={isPrivacyOpen}
        onOpenChange={setIsPrivacyOpen}
      />
    </VStack>
  );
}
