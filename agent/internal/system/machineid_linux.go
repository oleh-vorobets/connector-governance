package system

import "os"

func operatingSystemID() (string, error) {
	raw, err := os.ReadFile("/etc/machine-id")
	if err != nil {
		raw, err = os.ReadFile("/var/lib/dbus/machine-id")
	}
	return string(raw), err
}
