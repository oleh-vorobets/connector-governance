package enforcer_test

import (
	"crypto/sha256"
	"fmt"

	"connector-agent/internal/policy"
)

func requirements(contents string) policy.File {
	return policy.File{Path: "requirements.toml", Contents: contents}
}

func testPolicy(version int, contents string, others ...policy.File) policy.Policy {
	p := policy.Policy{Version: version, Files: append(others, requirements(contents))}
	p.Digest = digestOf(p)
	return p
}

func digestOf(p policy.Policy) string {
	return fmt.Sprintf("%x", sha256.Sum256([]byte(fmt.Sprintf("%d %q", p.Version, p.Files))))
}
