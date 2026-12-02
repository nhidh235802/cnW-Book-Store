import { useState } from 'react'
import { useLoaderData, useRouteLoaderData } from 'react-router'
import { PageHeader } from '@/admin/components/ui/page-header'
import { ADMIN_ROUTE_ID, type adminLoader } from '@/admin/features/auth/loaders'
import { Tabs } from '@/admin/components/ui/tabs'
import { AccountSettingsForm } from '../components/account-settings-form'
import { StoreSettingsForm } from '../components/store-settings-form'
import type { settingsLoader } from '../loaders'

const TABS = [
  { value: 'account', label: 'My account' },
  { value: 'store', label: 'Store' },
] as const

type SettingsTab = (typeof TABS)[number]['value']

export function SettingsPage() {
  const { store } = useLoaderData<typeof settingsLoader>()
  const { admin } = useRouteLoaderData<typeof adminLoader>(ADMIN_ROUTE_ID)!
  const [tab, setTab] = useState<SettingsTab>('account')

  return (
    <>
      <PageHeader title="Settings" />
      <Tabs items={TABS} value={tab} onChange={setTab} className="mb-5" />
      {tab === 'account' ? <AccountSettingsForm account={{ fullName: admin.fullName, email: admin.email }} /> : <StoreSettingsForm store={store} />}
    </>
  )
}
