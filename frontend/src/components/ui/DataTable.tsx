import type { ReactNode } from 'react'

export type TableColumn<Row> = {
  key: string
  heading: string
  render: (row: Row) => ReactNode
  align?: 'left' | 'right'
  rowHeader?: boolean
}

export function DataTable<Row>({
  caption,
  columns,
  rows,
  rowKey,
  footer,
}: {
  caption: string
  columns: TableColumn<Row>[]
  rows: Row[]
  rowKey: (row: Row) => string
  footer?: ReactNode
}) {
  return (
    <div className="table-scroll" role="region" aria-label={`${caption}. Scroll horizontally to view all columns.`} tabIndex={0}>
      <table className="data-table">
        <caption className="sr-only">{caption}</caption>
        <thead><tr>{columns.map((column) => <th key={column.key} scope="col" className={column.align === 'right' ? 'numeric' : undefined}>{column.heading}</th>)}</tr></thead>
        <tbody>{rows.map((row) => (
          <tr key={rowKey(row)}>{columns.map((column) => column.rowHeader
            ? <th key={column.key} scope="row" className={column.align === 'right' ? 'numeric' : undefined}>{column.render(row)}</th>
            : <td key={column.key} className={column.align === 'right' ? 'numeric' : undefined}>{column.render(row)}</td>)}</tr>
        ))}</tbody>
        {footer && <tfoot>{footer}</tfoot>}
      </table>
    </div>
  )
}
