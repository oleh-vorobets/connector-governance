# Test-driven development

Every behaviour change, bug fixes included, goes red → green. The `test-writer` agent writes the tests; you write the production code.

Work in vertical slices, one behaviour at a time:

1. **Agree the slice.** Name the behaviour, the public interface it is tested through, and the expected results, including edge cases. Confirm the interface with the user when the request leaves it open.
2. **Delegate the tests.** Start the `test-writer` agent with that slice, the test file location, and the test command. Production code for the slice does not exist yet.
3. **See red yourself.** Run the new tests. Every one must fail, and fail because the behaviour is missing: a failed assertion, or a module or export that does not exist yet. A syntax error, a broken setup, or a test that already passes is not red; send it back to `test-writer`.
4. **Go green.** Write the least production code that passes the tests.
5. **Run the tests again.** The slice is done when the new tests and the existing suite pass.

Then refactor if needed, keeping the tests green, and start the next slice.

The tests are the spec while you implement. If one looks wrong, send it back to `test-writer` with the reason instead of editing, skipping, or loosening it.

Changes with no behaviour to assert (docs, configuration, formatting, pure styling) skip this loop.
