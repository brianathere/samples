package main

import "C"

import "unsafe"

// Hello copies a greeting into a caller-provided C buffer.
//export Hello
func Hello(buffer *C.char, size C.size_t) {
	if buffer == nil || size == 0 {
		return
	}

	greeting := []byte("Hello, world from Go!\x00")
	destination := unsafe.Slice((*byte)(unsafe.Pointer(buffer)), int(size))
	copy(destination, greeting)
	destination[len(destination)-1] = 0
}

func main() {}
