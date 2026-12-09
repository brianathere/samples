module rdbms

go 1.26.0

require (
	connectrpc.com/connect v1.21.1
	github.com/toydb/client v0.0.0-00010101000000-000000000000
	golang.org/x/net v0.64.0
	google.golang.org/protobuf v1.36.12
)

require golang.org/x/text v0.45.0 // indirect

replace github.com/toydb/client => ../rdbms-client-lib-example
