import { describe, expect, it, vi } from 'vitest'
import { ToolRegistry } from '../ToolRegistry'

describe('ToolRegistry', () => {
  it('registers, looks up, enumerates, and exposes tool schemas', () => {
    const registry = new ToolRegistry()
    const handler = vi.fn(async (args: Record<string, unknown>) => args.item)
    const tool = {
      name: 'check_stock',
      description: 'Check product stock',
      parameters: {
        type: 'object',
        properties: { item: { type: 'string' } },
        required: ['item'],
      },
      handler,
    }

    registry.register(tool)

    expect(registry.get('check_stock')).toBe(tool)
    expect(registry.get('missing')).toBeUndefined()
    expect(registry.getAll()).toEqual([tool])
    expect(registry.getSchemas()).toEqual([{
      name: 'check_stock',
      description: 'Check product stock',
      parameters: tool.parameters,
    }])
  })

  it('executes a valid tool after checking its argument schema', async () => {
    const registry = new ToolRegistry()
    const handler = vi.fn(async (args: Record<string, unknown>) => ({ item: args.item }))
    registry.register({
      name: 'check_stock',
      description: 'Check product stock',
      parameters: {
        type: 'object',
        properties: { item: { type: 'string', minLength: 1 } },
        required: ['item'],
        additionalProperties: false,
      },
      handler,
    })

    await expect(registry.execute('check_stock', { item: 'Rice' })).resolves.toEqual({ item: 'Rice' })
    expect(handler).toHaveBeenCalledWith({ item: 'Rice' })
  })

  it('rejects unknown tools and invalid or missing arguments before execution', async () => {
    const registry = new ToolRegistry()
    const handler = vi.fn()
    registry.register({
      name: 'log_sale',
      description: 'Record a sale',
      parameters: {
        type: 'object',
        properties: {
          item: { type: 'string' },
          quantity: { type: 'integer', minimum: 1 },
        },
        required: ['item', 'quantity'],
      },
      handler,
    })

    await expect(registry.execute('missing', {})).rejects.toThrow('not registered')
    await expect(registry.execute('log_sale', { item: 'Beans', quantity: 0 }))
      .rejects.toThrow('quantity must be at least 1')
    await expect(registry.execute('log_sale', { item: 'Beans' }))
      .rejects.toThrow('arguments.quantity is required')
    expect(handler).not.toHaveBeenCalled()
  })

  it('rejects duplicate tool registrations', () => {
    const registry = new ToolRegistry()
    const tool = {
      name: 'lookup',
      description: 'Look up',
      parameters: { type: 'object' },
      handler: () => 'ok',
    }
    registry.register(tool)

    expect(() => registry.register(tool)).toThrow('already registered')
  })
})
