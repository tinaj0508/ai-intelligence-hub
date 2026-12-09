import { Link } from 'react-router-dom'
import { EmptyState } from '../components/ui'

export function NotFound({ what = '頁面' }: { what?: string }) {
  return (
    <div className="mx-auto max-w-lg py-16">
      <EmptyState title={`找不到此${what}`}>
        可能已更名或尚未收錄。<Link to="/" className="text-accent hover:underline">回到首頁</Link>
      </EmptyState>
    </div>
  )
}
