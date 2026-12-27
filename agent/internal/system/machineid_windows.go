package system

import (
	"syscall"
	"unsafe"
)

func operatingSystemID() (string, error) {
	path, err := syscall.UTF16PtrFromString(`SOFTWARE\Microsoft\Cryptography`)
	if err != nil {
		return "", err
	}
	var key syscall.Handle
	access := uint32(syscall.KEY_QUERY_VALUE | syscall.KEY_WOW64_64KEY)
	if err := syscall.RegOpenKeyEx(syscall.HKEY_LOCAL_MACHINE, path, 0, access, &key); err != nil {
		return "", err
	}
	defer syscall.RegCloseKey(key)

	name, err := syscall.UTF16PtrFromString("MachineGuid")
	if err != nil {
		return "", err
	}
	var value [128]uint16
	size := uint32(unsafe.Sizeof(value) - unsafe.Sizeof(value[0]))
	if err := syscall.RegQueryValueEx(key, name, nil, nil, (*byte)(unsafe.Pointer(&value[0])), &size); err != nil {
		return "", err
	}
	return syscall.UTF16ToString(value[:]), nil
}
