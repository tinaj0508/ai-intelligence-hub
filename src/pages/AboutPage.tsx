import { useData } from '../lib/db'
import { site } from '../lib/site'
import { fmtDate } from '../lib/format'
import { SafeLink } from '../components/ui'

export function AboutPage() {
  const idx = useData()
  const m = idx.db.manifest
  return (
    <article className="mx-auto max-w-3xl space-y-5">
      <header>
        <h1 className="text-xl font-semibold">關於 {site.name}</h1>
        <p className="mt-1 text-muted">{site.description}</p>
      </header>
      <section className="border-t border-line pt-5 space-y-3 text-sm leading-relaxed">
        <h2 className="text-base font-semibold">資料原則</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>每一則事件、企業關係與產品資料都附原始來源連結；沒有來源的資訊不會收錄。</li>
          <li>未公開或尚未核實的資訊會明確標示為「未公開／尚未核實」，不會以推測填補。</li>
          <li>標示為「分析」的段落是綜合判讀，與已證實的事實分開呈現。</li>
          <li>投資金額、估值與持股比例僅用於理解企業策略與產業關係，本站不提供任何投資建議。</li>
          <li>企業位置使用已查證的總部座標；未知時以縣市或國家層級顯示，不編造座標。</li>
          <li>同一事件只有一筆資料，每日情報、企業時間軸、產品頁與企業關係皆引用同一筆事件。</li>
        </ul>
      </section>
      <section className="border-t border-line pt-5 space-y-3 text-sm leading-relaxed">
        <h2 className="text-base font-semibold">安全與隱私</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>本站為純靜態網站，不串接任何 AI／LLM API，訪客無法觸發 AI 研究、生成新聞或寫入資料。</li>
          <li>搜尋與篩選完全在瀏覽器端執行，不會傳送關鍵字到任何伺服器。</li>
          <li>不使用追蹤程式或第三方腳本；主題偏好僅存在您的瀏覽器。</li>
          <li>資料由管理者於私人環境研究、驗證後提交，並經自動化驗證才部署。</li>
        </ul>
      </section>
      <section className="border-t border-line pt-5 text-sm">
        <h2 className="mb-2 text-base font-semibold">資料版本</h2>
        <dl className="grid grid-cols-2 gap-y-1.5 sm:grid-cols-3">
          <dt className="text-faint">資料更新</dt>
          <dd className="sm:col-span-2">{fmtDate(m.data_updated_at)}</dd>
          <dt className="text-faint">網站建置</dt>
          <dd className="sm:col-span-2">{m.generated_at.replace('T', ' ').slice(0, 16)} UTC</dd>
          <dt className="text-faint">收錄</dt>
          <dd className="sm:col-span-2">
            企業 {m.counts.companies} · 產品 {m.counts.products} · 事件 {m.counts.events} · 關係 {m.counts.relationships} · 日報 {m.counts.daily_briefs} · {m.counts.countries} 個國家／地區
          </dd>
          {site.repository_url && (
            <>
              <dt className="text-faint">原始碼</dt>
              <dd className="sm:col-span-2">
                <SafeLink href={site.repository_url} className="text-accent hover:underline">{site.repository_url}</SafeLink>
              </dd>
            </>
          )}
        </dl>
      </section>
    </article>
  )
}
