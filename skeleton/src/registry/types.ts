// Minimal subset of JSON Schema draft-07 needed for tool parameter definitions
export type JSONSchema7 = {
  type?: string | string[];
  properties?: Record<string, JSONSchema7>;
  required?: string[];
  description?: string;
  items?: JSONSchema7;
  enum?: unknown[];
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  maxItems?: number;
  minimum?: number;
  maximum?: number;
  additionalProperties?: boolean;
  [key: string]: unknown;
}

export interface ToolDefinition<TArgs = Record<string, unknown>> {
  name: string;
  description: string;
  parameters: JSONSchema7;
  handler: {
    bivarianceHack(args: TArgs): unknown | Promise<unknown>;
  }['bivarianceHack'];
}
