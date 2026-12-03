import { afterEach, describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createShopTools } from './shopTools'

const temporaryDirectories: string[] = []

function createFixture() {
  const directory = mkdtempSync(join(tmpdir(), 'wicked-shop-tools-'))
  temporaryDirectories.push(directory)
  const inventoryPath = join(directory, 'inventory.json')
  const salesPath = join(directory, 'sales.json')
  writeFileSync(inventoryPath, JSON.stringify({ Rice: 12 }), 'utf8')
  writeFileSync(salesPath, '[]', 'utf8')
  return { inventoryPath, salesPath }
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true })
  }
})

describe('shop tools', () => {
  it('appends a sale with an ISO timestamp to JSON', async () => {
    const paths = createFixture()
    const logSale = createShopTools(paths).find((tool) => tool.name === 'log_sale')
    expect(logSale).toBeDefined()

    const result = await logSale!.handler({ item: 'Rice', quantity: 2, price: 1500 })
    const sales = JSON.parse(readFileSync(paths.salesPath, 'utf8')) as Array<Record<string, unknown>>

    expect(result).toMatchObject({ item: 'Rice', quantity: 2, price: 1500 })
    expect(sales).toHaveLength(1)
    expect(new Date(String(sales[0].timestamp)).toISOString()).toBe(sales[0].timestamp)
  })

  it('returns stock for known items and zero for unknown items', async () => {
    const tools = createShopTools(createFixture())
    const checkStock = tools.find((tool) => tool.name === 'check_stock')
    expect(checkStock).toBeDefined()

    await expect(checkStock!.handler({ item: 'rice' })).resolves.toEqual({ item: 'rice', count: 12 })
    await expect(checkStock!.handler({ item: 'Unknown' })).resolves.toEqual({ item: 'Unknown', count: 0 })
  })

  it('drafts Pidgin for marker words and English otherwise', () => {
    const tool = createShopTools().find((entry) => entry.name === 'draft_customer_reply')
    expect(tool).toBeDefined()

    expect(tool!.handler({ customer_message: 'Abeg, how far?' })).toMatchObject({ language: 'Pidgin' })
    expect(tool!.handler({ customer_message: 'Do you have rice?' })).toMatchObject({ language: 'English' })
  })
})
