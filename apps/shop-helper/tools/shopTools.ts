import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { ToolDefinition } from 'skeleton'

interface ShopToolPaths {
  inventoryPath?: string
  salesPath?: string
}

interface SaleRecord {
  item: string
  quantity: number
  price: number
  timestamp: string
}

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, 'utf8')) as T
}

export function createShopTools(paths: ShopToolPaths = {}): ToolDefinition[] {
  const inventoryPath = paths.inventoryPath ?? resolve(process.cwd(), 'data', 'inventory.json')
  const salesPath = paths.salesPath ?? resolve(process.cwd(), 'data', 'sales.json')

  const logSale: ToolDefinition<{ item: string; quantity: number; price: number }> = {
    name: 'log_sale',
    description: 'Record a completed sale in the shop sales file.',
    parameters: {
      type: 'object',
      properties: {
        item: { type: 'string', minLength: 1 },
        quantity: { type: 'integer', minimum: 1 },
        price: { type: 'number', minimum: 0 },
      },
      required: ['item', 'quantity', 'price'],
      additionalProperties: false,
    },
    handler: async ({ item, quantity, price }) => {
      const sales = await readJson<SaleRecord[]>(salesPath)
      const sale: SaleRecord = {
        item,
        quantity,
        price,
        timestamp: new Date().toISOString(),
      }
      sales.push(sale)
      await writeFile(salesPath, `${JSON.stringify(sales, null, 2)}\n`, 'utf8')
      return sale
    },
  }

  const checkStock: ToolDefinition<{ item: string }> = {
    name: 'check_stock',
    description: 'Return the current stock count for a product.',
    parameters: {
      type: 'object',
      properties: { item: { type: 'string', minLength: 1 } },
      required: ['item'],
      additionalProperties: false,
    },
    handler: async ({ item }) => {
      const inventory = await readJson<Record<string, number>>(inventoryPath)
      const found = Object.entries(inventory).find(
        ([name]) => name.toLocaleLowerCase() === item.trim().toLocaleLowerCase(),
      )
      return { item, count: found?.[1] ?? 0 }
    },
  }

  const draftCustomerReply: ToolDefinition<{ customer_message: string }> = {
    name: 'draft_customer_reply',
    description: 'Draft a customer response in English or Nigerian Pidgin.',
    parameters: {
      type: 'object',
      properties: { customer_message: { type: 'string', minLength: 1 } },
      required: ['customer_message'],
      additionalProperties: false,
    },
    handler: ({ customer_message }) => {
      const pidginMarkers = /\b(?:abeg|dey|no wahala|oga|wahala|wetin|na|how far)\b/i
      return {
        language: pidginMarkers.test(customer_message) ? 'Pidgin' : 'English',
        reply: pidginMarkers.test(customer_message)
          ? 'No wahala, we go check am for you sharp sharp.'
          : 'Thanks for reaching out. We will be happy to help.',
      }
    },
  }

  return [logSale, checkStock, draftCustomerReply]
}
