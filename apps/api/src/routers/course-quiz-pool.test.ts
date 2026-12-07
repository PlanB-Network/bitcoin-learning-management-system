/// <reference types="mocha" />

import assert from 'node:assert';

import { createPostgresClient } from '@blms/database';

import type { Dependencies } from '#src/dependencies.js';
import type { Context } from '#src/trpc/index.js';

import { trpcRouter } from './trpc-router.js';

// `content.getCourseQuizQuestions` is served only when the
// `courseQuizPool` option (`COURSE_QUIZ_POOL`) is on.

// Initialise the module-level `sql` helper. No connection is opened: the fake
// client below never executes a query.
createPostgresClient({
  database: 'test',
  host: '127.0.0.1',
  password: 'test',
  port: 1,
  username: 'test',
});

const COURSE_ID = '2b7dc507-81e3-4b70-88e6-41ed44239966';

const createCaller = (courseQuizPool: boolean) => {
  let queries = 0;

  const dependencies = {
    config: { courseQuizPool },
    postgres: {
      exec: async () => {
        queries += 1;
        return [];
      },
    },
  } as unknown as Dependencies;

  // Test double: only the parts of the Express context the procedures read.
  const ctx = {
    dependencies: { ...dependencies, log: () => {} },
    log: () => {},
    req: { log: () => {}, session: {} },
    requestId: 'test',
    res: {},
    sessionId: 'test',
  } as unknown as Context;

  return {
    caller: trpcRouter.createCaller(ctx),
    queries: () => queries,
  };
};

describe('course quiz pool', () => {
  it('is NOT_FOUND, without a query, when the option is off', async () => {
    const { caller, queries } = createCaller(false);

    const error = await caller.content
      .getCourseQuizQuestions({ courseId: COURSE_ID, language: 'en' })
      .then(
        () => undefined,
        (e: unknown) => e,
      );

    assert.match(String((error as { code?: string })?.code), /NOT_FOUND/);
    assert.equal(queries(), 0, 'the pool was read while switched off');
  });

  it("returns the course's questions when the option is on", async () => {
    const { caller, queries } = createCaller(true);

    const questions = await caller.content.getCourseQuizQuestions({
      courseId: COURSE_ID,
      language: 'en',
    });

    assert.deepEqual(questions, []);
    assert.equal(queries(), 1);
  });
});
