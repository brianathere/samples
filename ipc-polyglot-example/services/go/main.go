package main

import (
	"bufio"
	"log"
	"net"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
)

func handle(connection net.Conn) {
	defer connection.Close()
	scanner := bufio.NewScanner(connection)
	writer := bufio.NewWriter(connection)
	for scanner.Scan() {
		_, _ = writer.WriteString(strings.ToUpper(scanner.Text()) + "\n")
		if err := writer.Flush(); err != nil {
			return
		}
	}
}

func main() {
	_ = os.MkdirAll("run", 0755)
	socket := filepath.Join("run", "uppercase.sock")
	_ = os.Remove(socket)
	listener, err := net.Listen("unix", socket)
	if err != nil {
		log.Fatal(err)
	}
	defer listener.Close()
	defer os.Remove(socket)
	log.Printf("uppercase service listening on %s", socket)
	shutdown := make(chan struct{})
	shutdownSignal := make(chan os.Signal, 1)
	signal.Notify(shutdownSignal, os.Interrupt, syscall.SIGTERM)
	go func() {
		<-shutdownSignal
		log.Println("uppercase service stopping")
		close(shutdown)
		_ = listener.Close()
	}()
	for {
		connection, err := listener.Accept()
		if err != nil {
			select {
			case <-shutdown:
				return
			default:
			}
			log.Printf("accept: %v", err)
			continue
		}
		go handle(connection)
	}
}
