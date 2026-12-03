#!/usr/bin/env node
'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { parseSpell } = require('skeleton')

function usage() {
  console.error('Usage: npm run validate:spell -- --file <path-to-spell.md>')
  process.exitCode = 2
}

function parseFileArgument(args) {
  let filePath

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index]

    if (argument === '--file') {
      if (filePath || !args[index + 1] || args[index + 1].startsWith('--')) {
        return null
      }
      filePath = args[index + 1]
      index += 1
      continue
    }

    if (argument.startsWith('--file=')) {
      if (filePath || argument.length === '--file='.length) return null
      filePath = argument.slice('--file='.length)
      continue
    }

    return null
  }

  return filePath || null
}

function main() {
  const fileArgument = parseFileArgument(process.argv.slice(2))
  if (!fileArgument) {
    usage()
    return
  }

  const absolutePath = path.resolve(process.cwd(), fileArgument)
  let source
  try {
    source = fs.readFileSync(absolutePath, 'utf8')
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    console.error(`Spell validation could not be completed: unable to read "${fileArgument}": ${detail}`)
    process.exitCode = 1
    return
  }

  let result
  try {
    result = parseSpell(source)
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    console.error(`Spell validation could not be completed: parser failed: ${detail}`)
    process.exitCode = 1
    return
  }

  if ('kind' in result) {
    console.error(`Spell validation failed for "${fileArgument}": ${result.message}`)
    process.exitCode = 1
    return
  }

  console.log(`Spell "${result.name}" is valid.`)
}

main()
