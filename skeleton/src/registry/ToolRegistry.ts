import type { ToolDefinition, JSONSchema7 } from './types'

function matchesType(value: unknown, type: string): boolean {
  switch (type) {
    case 'array':
      return Array.isArray(value)
    case 'object':
      return value !== null && typeof value === 'object' && !Array.isArray(value)
    case 'integer':
      return typeof value === 'number' && Number.isInteger(value)
    case 'number':
      return typeof value === 'number' && Number.isFinite(value)
    case 'null':
      return value === null
    case 'string':
    case 'boolean':
      return typeof value === type
    default:
      return true
  }
}

function isDeepEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true
  if (left === null || right === null || typeof left !== 'object' || typeof right !== 'object') {
    return false
  }

  if (Array.isArray(left) !== Array.isArray(right)) return false
  const leftKeys = Object.keys(left)
  const rightKeys = Object.keys(right)
  return leftKeys.length === rightKeys.length &&
    leftKeys.every((key) =>
      Object.prototype.hasOwnProperty.call(right, key) &&
      isDeepEqual(
        (left as Record<string, unknown>)[key],
        (right as Record<string, unknown>)[key],
      ),
    )
}

function validateValue(schema: JSONSchema7, value: unknown, path: string): string[] {
  const errors: string[] = []
  const expectedTypes = schema.type === undefined
    ? []
    : Array.isArray(schema.type) ? schema.type : [schema.type]

  if (expectedTypes.length && !expectedTypes.some((type) => matchesType(value, type))) {
    return [`${path} must be ${expectedTypes.join(' or ')}`]
  }

  if (schema.enum && !schema.enum.some((allowed) => isDeepEqual(value, allowed))) {
    errors.push(`${path} must be one of the allowed values`)
  }

  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      errors.push(`${path} must contain at least ${schema.minLength} characters`)
    }
    if (schema.maxLength !== undefined && value.length > schema.maxLength) {
      errors.push(`${path} must contain at most ${schema.maxLength} characters`)
    }
  }

  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) {
      errors.push(`${path} must be at least ${schema.minimum}`)
    }
    if (schema.maximum !== undefined && value > schema.maximum) {
      errors.push(`${path} must be at most ${schema.maximum}`)
    }
  }

  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      errors.push(`${path} must contain at least ${schema.minItems} items`)
    }
    if (schema.maxItems !== undefined && value.length > schema.maxItems) {
      errors.push(`${path} must contain at most ${schema.maxItems} items`)
    }
    if (schema.items) {
      value.forEach((item, index) => {
        errors.push(...validateValue(schema.items!, item, `${path}[${index}]`))
      })
    }
  }

  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    const objectValue = value as Record<string, unknown>
    for (const required of schema.required ?? []) {
      if (!Object.prototype.hasOwnProperty.call(objectValue, required)) {
        errors.push(`${path}.${required} is required`)
      }
    }
    for (const [key, propertySchema] of Object.entries(schema.properties ?? {})) {
      if (Object.prototype.hasOwnProperty.call(objectValue, key)) {
        errors.push(...validateValue(propertySchema, objectValue[key], `${path}.${key}`))
      }
    }
    if (schema.additionalProperties === false && schema.properties) {
      for (const key of Object.keys(objectValue)) {
        if (!Object.prototype.hasOwnProperty.call(schema.properties, key)) {
          errors.push(`${path}.${key} is not allowed`)
        }
      }
    }
  }

  return errors
}

export class ToolRegistry {
  private readonly tools = new Map<string, ToolDefinition>()

  register(tool: ToolDefinition): void {
    if (!tool.name.trim()) {
      throw new Error('Tool name must not be empty.')
    }
    if (this.tools.has(tool.name)) {
      throw new Error(`Tool "${tool.name}" is already registered.`)
    }
    this.tools.set(tool.name, tool)
  }

  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name)
  }

  getAll(): ToolDefinition[] {
    return [...this.tools.values()]
  }

  getSchemas(): { name: string; description: string; parameters: JSONSchema7 }[] {
    return this.getAll().map(({ name, description, parameters }) => ({
      name,
      description,
      parameters,
    }))
  }

  validate(name: string, args: unknown): string[] {
    const tool = this.tools.get(name)
    if (!tool) return [`Tool "${name}" is not registered`]
    return validateValue(tool.parameters, args, 'arguments')
  }

  async execute(name: string, args: unknown): Promise<unknown> {
    const tool = this.tools.get(name)
    if (!tool) {
      throw new Error(`Tool "${name}" is not registered.`)
    }

    const errors = this.validate(name, args)
    if (errors.length) {
      throw new Error(`Invalid arguments for "${name}": ${errors.join('; ')}.`)
    }

    if (args === null || typeof args !== 'object' || Array.isArray(args)) {
      throw new Error(`Invalid arguments for "${name}": expected an object.`)
    }

    return tool.handler(args as Record<string, unknown>)
  }
}
