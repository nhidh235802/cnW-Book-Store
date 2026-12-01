import { useState } from 'react'
import { useLoaderData } from 'react-router'
import { PageHeader } from '@/admin/components/ui/page-header'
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
  const { account, store } = useLoaderData<typeof settingsLoader>()
  const [tab, setTab] = useState<SettingsTab>('account')

  return (
    <>
      <PageHeader title="Settings" />
      <Tabs items={TABS} value={tab} onChange={setTab} className="mb-5" />
      {tab === 'account' ? <AccountSettingsForm account={account} /> : <StoreSettingsForm store={store} />}
    </>
  )
}
