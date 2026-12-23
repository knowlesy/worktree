import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

// These run the commands against real repositories in a temporary folder.

const h = vi.hoisted(() => ({ pick: [] as ((items: any[]) => any)[], input: '', errors: [] as string[], added: [] as string[] }));

vi.mock('vscode', async () => {
    const p = await import('path');
    const file = (fsPath: string) => ({ fsPath });
    return {
        Uri: { file, joinPath: (u: any, ...s: string[]) => file(p.join(u.fsPath, ...s)) },
        ProgressLocation: { Notification: 15 },
        TreeItem: class { constructor(public label: string) {} },
        TreeItemCollapsibleState: { None: 0, Expanded: 2 },
        ThemeIcon: class { constructor(public id: string) {} },
        window: {
            showQuickPick: async (items: any[]) => h.pick.shift()!(items),
            showInputBox: async () => h.input,
            showErrorMessage: (m: string) => { h.errors.push(m); },
            showInformationMessage: () => {},
            showWarningMessage: () => {},
            withProgress: async (_o: unknown, f: () => unknown) => f(),
        },
        workspace: {
            asRelativePath: (x: string) => x,
            updateWorkspaceFolders: (_s: number, _d: number, ...f: any[]) => { h.added.push(...f.map((x) => x.uri.fsPath)); },
        },
    };
});

import { addWorktreeCommand } from '../../commands/addWorktree';
import { duplicateWorktreeCommand } from '../../commands/duplicateWorktree';
import { listWorktrees } from '../../git/worktreeCore';
import { WorktreeNode } from '../../views/worktreeNode';

let root: string;
const api = { git: { path: 'git' } } as any;
const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
const git = (repo: string, ...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd: repo, env, encoding: 'utf8', stdio: 'pipe' }).trim();
const makeRepo = (name: string) => {
    const repo = path.join(root, name);
    fs.mkdirSync(repo, { recursive: true });
    git(repo, 'init', '-q', '-b', 'main');
    git(repo, 'commit', '-q', '--allow-empty', '-m', 'one');
    return repo;
};
const branchAt = (dir: string) => git(dir, 'rev-parse', '--symbolic-full-name', 'HEAD');
const newBranch = (items: any[]) => items[0];
const all = (items: any[]) => items;

beforeEach(() => {
    root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'wt-')));
    Object.assign(h, { pick: [], input: '', errors: [], added: [] });
});
afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

describe('Add Worktree', () => {
    it('checks out a branch picked from another repository by its short name', async () => {
        const a = makeRepo('one/a');
        const b = makeRepo('two/b');
        git(b, 'worktree', 'add', '-q', '-b', 'feature/x', '../b-x');
        h.pick = [(items) => [items[0]], (items) => items.find((i) => i.label.includes('feature/x'))];

        await addWorktreeCommand(api, new Set([a, b]));

        expect(h.errors).toEqual([]);
        expect(git(a, 'for-each-ref', '--format=%(refname)', 'refs/heads')).toBe('refs/heads/feature/x\nrefs/heads/main');
        expect(branchAt(path.join(root, 'one/feature-x'))).toBe('refs/heads/feature/x');
        expect(h.added).toEqual([path.join(root, 'one/feature-x')]);
    });

    it('checks out a branch that exists locally instead of detaching HEAD', async () => {
        const a = makeRepo('one/a');
        const b = makeRepo('two/b');
        git(a, 'branch', 'feature/x');
        git(b, 'worktree', 'add', '-q', '-b', 'feature/x', '../b-x');
        h.pick = [(items) => [items[0]], (items) => items.find((i) => i.label.includes('feature/x'))];

        await addWorktreeCommand(api, new Set([a, b]));

        expect(branchAt(path.join(root, 'one/feature-x'))).toBe('refs/heads/feature/x');
    });

    it('adds the same branch to repositories that sit side by side', async () => {
        const repos = [makeRepo('a'), makeRepo('b'), makeRepo('c')];
        h.pick = [all, newBranch];
        h.input = 'feature/y';

        await addWorktreeCommand(api, new Set(repos));

        expect(h.errors).toEqual([]);
        expect(h.added).toEqual(['feature-y', 'b-feature-y', 'c-feature-y'].map((d) => path.join(root, d)));
        for (const dir of h.added) { expect(branchAt(dir)).toBe('refs/heads/feature/y'); }
    });

    it('creates a branch even when a tag has that name', async () => {
        const a = makeRepo('a');
        git(a, 'tag', 'v1');
        h.pick = [newBranch];
        h.input = 'v1';

        await addWorktreeCommand(api, new Set([a]));

        expect(h.errors).toEqual([]);
        expect(branchAt(path.join(root, 'v1'))).toBe('refs/heads/v1');
    });
});

describe('Duplicate', () => {
    const nodeFor = async (repo: string, branch: string) =>
        new WorktreeNode(repo, (await listWorktrees('git', repo)).find((w) => w.branch === `refs/heads/${branch}`)!);

    it('copies a worktree branch into the repository next door', async () => {
        const a = makeRepo('a');
        const b = makeRepo('b');
        git(a, 'worktree', 'add', '-q', '-b', 'fix', '../fix');
        h.pick = [all];

        await duplicateWorktreeCommand(api, new Set([a, b]), await nodeFor(a, 'fix'));

        expect(h.errors).toEqual([]);
        expect(branchAt(path.join(root, 'b-fix'))).toBe('refs/heads/fix');
    });

    it('explains a branch name it cannot turn into a folder', async () => {
        const a = makeRepo('a');
        const b = makeRepo('b');
        git(a, 'worktree', 'add', '-q', '-b', '日本', '../jp');
        h.pick = [all];

        await duplicateWorktreeCommand(api, new Set([a, b]), await nodeFor(a, '日本'));

        expect(h.errors).toEqual(['Invalid branch name provided.']);
    });
});

describe('tree view', () => {
    it('has no undefined commit for a bare repository', async () => {
        git(root, 'init', '-q', '--bare', 'bare.git');
        const [wt] = await listWorktrees('git', path.join(root, 'bare.git'));
        expect(new WorktreeNode(root, wt).tooltip).toBe(`Path: ${path.join(root, 'bare.git')}`);
    });
});
