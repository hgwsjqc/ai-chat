/** manifest.json 结构（与 skills/{id}/manifest.json 或内置 manifests/{id}.json 对齐） */

export type SkillParamType = 'string' | 'array' | 'number';

export interface SkillToolParameterDef {
  name: string;
  type: SkillParamType;
  itemType?: 'string';
  description: string;
  optional?: boolean;
}

/** api/scripts 下脚本：JSON 侧车写入 uploads/skills-out */
export interface PythonJsonArtifactExecutor {
  kind: 'pythonJsonArtifact';
  script: string;
  fileExtension: string;
  payloadFields: string[];
  successMessage: string;
}

/** hgwsjqc-skills/skills/{id}/ 下脚本：按 argv 调用，cwd 一般为 scripts/ 以便 import */
export interface SkillRepoArgvExecutor {
  kind: 'skillRepoArgv';
  /** 相对技能根目录，如 scripts/extract_form_structure.py */
  scriptRelativePath: string;
  /** 相对技能根目录，默认 scripts */
  cwdRelative?: string;
  /** 组装 argv：param 从工具参数取值；literal 为固定片段；param 可 optional 跳过（若参数未传） */
  argvTemplate: Array<
    { param: string; optional?: boolean } | { literal: string }
  >;
  /** 运行结束后将这些参数键对应的路径文件复制到 skills-out 并登记为可下载产物 */
  artifactOutputKeys?: string[];
  /** 由「前缀参数」+ 后缀生成产物路径（如 thumbnail 的 outputPrefix → outputPrefix.jpg） */
  artifactFromPrefix?: { param: string; suffix: string };
}

export type SkillToolExecutor = PythonJsonArtifactExecutor | SkillRepoArgvExecutor;

export interface SkillSupplementaryDoc {
  relativePath: string;
  maxSlice: number;
}

export interface SkillToolDef {
  name: string;
  description: string;
  parameters: SkillToolParameterDef[];
  executor: SkillToolExecutor;
}

export interface SkillManifest {
  id: string;
  extractorKey?: string;
  supplementaryDocs?: SkillSupplementaryDoc[];
  tools: SkillToolDef[];
  includeExtractedTextTool?: boolean;
}
