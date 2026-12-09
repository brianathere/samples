module docdb-client-app

go 1.26.0

require github.com/docdb/client v0.0.0

require (
	connectrpc.com/connect v1.21.1 // indirect
	golang.org/x/net v0.64.0 // indirect
	golang.org/x/text v0.45.0 // indirect
	google.golang.org/protobuf v1.36.12 // indirect
)

replace github.com/docdb/client => ../docdb-client-lib-example
