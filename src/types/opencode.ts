import type { Timestamp } from 'firebase/firestore';

export type ProjectLanguage =
  | 'TypeScript'
  | 'Python'
  | 'Rust'
  | 'Go'
  | 'JavaScript'
  | 'C++'
  | 'Other';

export type ProjectLicense =
  | 'MIT'
  | 'Apache-2.0'
  | 'GPL-3.0'
  | 'BSD-3-Clause'
  | 'MPL-2.0';

export type ProjectDifficulty = 'iniciante' | 'intermediario' | 'avancado';

export type ProjectVisibility = 'public' | 'private';

export type IssueStatus = 'aberta' | 'em_progresso' | 'fechada';

export type IssueLabel =
  | 'good-first-issue'
  | 'bug'
  | 'feature'
  | 'docs'
  | 'refactor';

export type PullRequestStatus = 'aberto' | 'mesclado' | 'fechado';

export type DiscussionCategory = 'arquitetura' | 'duvida' | 'rfc' | 'anuncio';

export type MemberRole = 'owner' | 'maintainer' | 'contributor';

export interface DeveloperProfile {
  uid: string;
  displayName: string;
  handle: string;
  bio: string;
  skills: string[];
  avatarUrl: string;
  githubUrl: string;
  contributionsCount: number;
  isPublic: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Project {
  id: string;
  slug: string;
  name: string;
  description: string;
  language: ProjectLanguage;
  license: ProjectLicense;
  difficulty: ProjectDifficulty;
  tags: string[];
  visibility: ProjectVisibility;
  ownerId: string;
  ownerName: string;
  ownerHandle: string;
  starsCount: number;
  openIssuesCount: number;
  contributorsCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ProjectMember {
  uid: string;
  displayName: string;
  handle: string;
  avatarUrl: string;
  role: MemberRole;
  joinedAt?: Timestamp;
}

export interface ProjectFile {
  id: string;
  path: string;
  language: string;
  content: string;
  lastUpdatedBy: string;
  lastUpdatedByName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ProjectIssue {
  id: string;
  title: string;
  description: string;
  status: IssueStatus;
  label: IssueLabel;
  authorId: string;
  authorName: string;
  assigneeId: string;
  assigneeName: string;
  commentsCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  projectId?: string;
  projectName?: string;
}

export interface PullRequest {
  id: string;
  title: string;
  description: string;
  targetFileId: string;
  targetFilePath: string;
  originalContent: string;
  proposedContent: string;
  status: PullRequestStatus;
  authorId: string;
  authorName: string;
  linkedIssueId: string;
  commentsCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CommentEntry {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  body: string;
  createdAt?: Timestamp;
}

export interface Discussion {
  id: string;
  title: string;
  body: string;
  category: DiscussionCategory;
  authorId: string;
  authorName: string;
  repliesCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type AppView = 'explore' | 'my-projects' | 'open-issues' | 'contributors' | 'project-detail';
export type ProjectTab = 'code' | 'issues' | 'prs' | 'discussions' | 'members';
