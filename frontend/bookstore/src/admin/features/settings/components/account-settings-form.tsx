import { useState } from 'react'
import { Avatar } from '@/admin/components/ui/avatar'
import { Button } from '@/admin/components/ui/button'
import { Card, CardBody, CardHeader } from '@/admin/components/ui/card'
import { Field, Form, FormError, FormGrid, Input } from '@/admin/components/ui/form'
import { ImageUploadButton } from '@/admin/components/ui/image-upload-button'
import { useAction } from '@/admin/hooks/use-action'
import { useFormState } from '@/admin/hooks/use-form-state'
import { isPhone } from '@/admin/lib/format'
import { leaveToLogin } from '@/admin/lib/http'
import { AVATAR_RULES } from '@/admin/lib/upload'
import { settingsApi } from '../api'
import type { AdminAccount } from '../types'

/** Cùng quy tắc với backend: tối thiểu 8 ký tự, có chữ và số. */
const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/

/** Tab "My account": hồ sơ (tên, điện thoại, ảnh) và đổi mật khẩu. */
export function AccountSettingsForm({ account }: { account: AdminAccount }) {
  return (
    <div className="space-y-5">
      <ProfileForm account={account} />
      <PasswordForm />
    </div>
  )
}

function ProfileForm({ account }: { account: AdminAccount }) {
  const form = useFormState({ fullName: account.fullName, phone: account.phone ?? '' })
  const [avatarUrl, setAvatarUrl] = useState(account.avatarUrl)
  const [uploading, setUploading] = useState(false)
  const [errors, setErrors] = useState<{ fullName?: string; phone?: string }>({})
  const [saved, setSaved] = useState(false)
  const save = useAction(settingsApi.updateProfile)

  function changeAvatar(url: string | null) {
    setSaved(false)
    setAvatarUrl(url)
  }

  async function handleSubmit() {
    setSaved(false)
    const fullName = form.values.fullName.trim()
    const phone = form.values.phone.trim()
    const nextErrors = {
      fullName: fullName ? undefined : 'Full name is required.',
      phone: !phone || isPhone(phone) ? undefined : 'Use 8 to 15 digits, optionally starting with +.',
    }
    setErrors(nextErrors)
    if (nextErrors.fullName || nextErrors.phone) return
    const changedAvatar = avatarUrl === account.avatarUrl ? {} : { avatarUrl }
    setSaved(await save.run({ fullName, phone: phone || null, ...changedAvatar }))
  }

  return (
    <Card>
      <CardHeader title="Admin account" />
      <CardBody>
        <Form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar name={account.fullName} src={avatarUrl} className="size-16 text-lg" />
            <div className="space-y-2">
              <div className="flex flex-wrap items-start gap-3">
                <ImageUploadButton
                  kind="avatar"
                  label={avatarUrl ? 'Change photo' : 'Upload photo'}
                  disabled={save.pending}
                  uploading={uploading}
                  onUploadingChange={setUploading}
                  onUploaded={changeAvatar}
                />
                {avatarUrl && (
                  <Button variant="subtle" disabled={uploading || save.pending} onClick={() => changeAvatar(null)}>
                    Remove photo
                  </Button>
                )}
              </div>
              <p className="text-xs text-ink-muted">{AVATAR_RULES}. Saved with the account changes.</p>
            </div>
          </div>
          <FormGrid>
            <Field label="Full name" required error={errors.fullName}>
              <Input autoComplete="name" maxLength={100} {...form.field('fullName')} />
            </Field>
            <Field label="Phone" error={errors.phone}>
              <Input type="tel" autoComplete="tel" maxLength={15} {...form.field('phone')} />
            </Field>
            <Field label="Email address" hint="Email cannot be changed.">
              <Input type="email" value={account.email} disabled readOnly />
            </Field>
          </FormGrid>
          <FormError message={save.error} />
          <div className="flex items-center justify-end gap-4 pt-2">
            {saved && <span className="text-[13px] text-brand-600">Changes saved.</span>}
            <Button type="submit" disabled={save.pending || uploading} className="min-w-44">
              {save.pending ? 'Saving…' : 'Save account changes'}
            </Button>
          </div>
        </Form>
      </CardBody>
    </Card>
  )
}

type PasswordErrors = Partial<Record<'currentPassword' | 'newPassword' | 'confirmPassword', string>>

function PasswordForm() {
  const form = useFormState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [errors, setErrors] = useState<PasswordErrors>({})
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit() {
    const { currentPassword, newPassword, confirmPassword } = form.values
    const nextErrors: PasswordErrors = {}
    if (!currentPassword) nextErrors.currentPassword = 'Enter your current password.'
    if (!PASSWORD_PATTERN.test(newPassword)) {
      nextErrors.newPassword = 'Use at least 8 characters with letters and numbers.'
    }
    if (newPassword !== confirmPassword) nextErrors.confirmPassword = 'Passwords do not match.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    // Không dùng useAction: thành công là hết phiên, không được chạy lại loader mà phải về trang login.
    setPending(true)
    setError(null)
    try {
      await settingsApi.changePassword({ currentPassword, newPassword })
      leaveToLogin()
    } catch (cause) {
      if (cause instanceof Response) leaveToLogin()
      else setError(cause instanceof Error ? cause.message : 'Something went wrong. Please try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <Card>
      <CardHeader title="Change password" description="You will be signed out of every device." />
      <CardBody>
        <Form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-x-5 gap-y-4 md:grid-cols-3">
            <Field label="Current password" error={errors.currentPassword}>
              <Input type="password" autoComplete="current-password" placeholder="Enter current password" {...form.field('currentPassword')} />
            </Field>
            <Field label="New password" error={errors.newPassword}>
              <Input type="password" autoComplete="new-password" placeholder="Enter new password" {...form.field('newPassword')} />
            </Field>
            <Field label="Confirm new password" error={errors.confirmPassword}>
              <Input type="password" autoComplete="new-password" placeholder="Re-enter new password" {...form.field('confirmPassword')} />
            </Field>
          </div>
          <FormError message={error} />
          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={pending} className="min-w-44">
              {pending ? 'Saving…' : 'Change password'}
            </Button>
          </div>
        </Form>
      </CardBody>
    </Card>
  )
}
