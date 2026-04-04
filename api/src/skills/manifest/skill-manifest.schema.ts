import { z } from 'zod';

const SkillToolParameterDefSchema = z.object({
  name: z.string().min(1),
  type: z.enum(['string', 'array', 'number']),
  itemType: z.enum(['string']).optional(),
  description: z.string(),
  optional: z.boolean().optional(),
});

const ArgvPartSchema = z.union([
  z.object({
    param: z.string().min(1),
    optional: z.boolean().optional(),
  }),
  z.object({ literal: z.string() }),
]);

const PythonJsonArtifactExecutorSchema = z.object({
  kind: z.literal('pythonJsonArtifact'),
  script: z.string().min(1),
  fileExtension: z.string().min(1),
  payloadFields: z.array(z.string()),
  successMessage: z.string(),
});

const SkillRepoArgvExecutorSchema = z.object({
  kind: z.literal('skillRepoArgv'),
  scriptRelativePath: z.string().min(1),
  cwdRelative: z.string().min(1).optional(),
  argvTemplate: z.array(ArgvPartSchema).min(1),
  artifactOutputKeys: z.array(z.string()).optional(),
  artifactFromPrefix: z
    .object({
      param: z.string(),
      suffix: z.string(),
    })
    .optional(),
});

const ExecutorSchema = z.discriminatedUnion('kind', [
  PythonJsonArtifactExecutorSchema,
  SkillRepoArgvExecutorSchema,
]);

const SkillToolDefSchema = z.object({
  name: z.string().min(1),
  description: z.string(),
  parameters: z.array(SkillToolParameterDefSchema),
  executor: ExecutorSchema,
});

export const SkillManifestSchema = z.object({
  id: z.string().min(1),
  extractorKey: z.string().min(1).optional(),
  supplementaryDocs: z
    .array(
      z.object({
        relativePath: z.string().min(1),
        maxSlice: z.number().int().positive(),
      }),
    )
    .optional(),
  tools: z.array(SkillToolDefSchema),
  includeExtractedTextTool: z.boolean().optional(),
});
