package system

import (
	"errors"
	"os/exec"
	"regexp"
)

var platformUUID = regexp.MustCompile(`"IOPlatformUUID" = "([^"]+)"`)

func operatingSystemID() (string, error) {
	out, err := exec.Command("/usr/sbin/ioreg", "-rd1", "-c", "IOPlatformExpertDevice").Output()
	if err != nil {
		return "", err
	}
	match := platformUUID.FindSubmatch(out)
	if match == nil {
		return "", errors.New("ioreg reports no platform UUID")
	}
	return string(match[1]), nil
}
