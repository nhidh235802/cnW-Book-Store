import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Field, Form, FormError, Input } from '@/components/ui/form'
import { useFormState } from '@/hooks/use-form-state'
import { session } from '@/lib/http'
import { safeNext } from '../loaders'

export function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const form = useFormState({ email: '', password: '' })
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit() {
    const email = form.values.email.trim()
    const { password } = form.values
    if (!email || !password) {
      setError('Enter your email and password.')
      return
    }
    setPending(true)
    setError(null)
    try {
      await session.login(email, password)
      navigate(safeNext(searchParams.get('next')), { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not sign in. Please try again.')
      setPending(false)
    }
  }

  return (
    <main className="flex min-h-full items-center justify-center bg-surface-muted px-4 py-12">
      <div className="w-full max-w-sm">
        <p className="mb-6 text-center text-lg font-bold tracking-wide">BOOKSTORE</p>
        <Card>
          <CardHeader title="Sign in" description="Store administration" />
          <CardBody>
            <Form onSubmit={handleSubmit} className="space-y-4">
              <Field label="Email">
                <Input type="email" autoComplete="username" autoFocus {...form.field('email')} />
              </Field>
              <Field label="Password">
                <Input type="password" autoComplete="current-password" {...form.field('password')} />
              </Field>
              <FormError message={error} />
              <Button type="submit" className="w-full" disabled={pending}>
                {pending ? 'Signing in…' : 'Sign in'}
              </Button>
            </Form>
          </CardBody>
        </Card>
      </div>
    </main>
  )
}
