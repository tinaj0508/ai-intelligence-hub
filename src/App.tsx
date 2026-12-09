import { HashRouter, Route, Routes } from 'react-router-dom'
import { DataProvider, useDataState } from './lib/db'
import { Layout } from './components/Layout'
import { HomePage } from './pages/HomePage'
import { CompaniesPage } from './pages/CompaniesPage'
import { CompanyPage } from './pages/CompanyPage'
import { EventPage } from './pages/EventPage'
import { DailyPage } from './pages/DailyPage'
import { ProductsPage } from './pages/ProductsPage'
import { ProductPage } from './pages/ProductPage'
import { SearchPage } from './pages/SearchPage'
import { AboutPage } from './pages/AboutPage'
import { NotFound } from './pages/NotFound'
import { IndustryChainPage } from './pages/IndustryChainPage'
import { ChainCategoryPage } from './pages/ChainCategoryPage'
import { site } from './lib/site'

function DataGate() {
  const s = useDataState()
  if (s.status === 'loading')
    return (
      <div className="grid min-h-dvh place-items-center text-sm text-muted" role="status">
        載入 {site.name} 資料中…
      </div>
    )
  if (s.status === 'error')
    return (
      <div className="grid min-h-dvh place-items-center p-6 text-center" role="alert">
        <div>
          <p className="font-semibold">資料載入失敗</p>
          <p className="mt-1 text-sm text-muted">請重新整理頁面。（{s.message}）</p>
        </div>
      </div>
    )
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="industry-chain" element={<IndustryChainPage />} />
        <Route path="industry-chain/:groupId" element={<ChainCategoryPage />} />
        <Route path="industry-chain/:groupId/:categoryId" element={<ChainCategoryPage />} />
        <Route path="companies" element={<CompaniesPage />} />
        <Route path="companies/:id" element={<CompanyPage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="products/:id" element={<ProductPage />} />
        <Route path="events/:id" element={<EventPage />} />
        <Route path="daily" element={<DailyPage />} />
        <Route path="daily/:date" element={<DailyPage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return (
    <HashRouter>
      <DataProvider>
        <DataGate />
      </DataProvider>
    </HashRouter>
  )
}
