#include <ctype.h>
#include <errno.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/un.h>
#include <unistd.h>

#define SOCKET_PATH "run/lowercase.sock"
#define BUFFER_SIZE 4096

static int server_fd = -1;

static void stop_service(int signal_number) {
    (void)signal_number;
    const char message[] = "lowercase service stopping\n";
    ssize_t ignored = write(STDERR_FILENO, message, sizeof(message) - 1);
    (void)ignored;
    if (server_fd >= 0) close(server_fd);
    unlink(SOCKET_PATH);
}

static void handle_client(int client_fd) {
    char buffer[BUFFER_SIZE];
    size_t used = 0;
    char byte;

    while (used < sizeof(buffer) - 1) {
        ssize_t count = read(client_fd, &byte, 1);
        if (count <= 0 || byte == '\n') break;
        buffer[used++] = byte;
    }
    buffer[used] = '\0';

    for (size_t index = 0; index < used; index++) {
        buffer[index] = (char)tolower((unsigned char)buffer[index]);
    }

    buffer[used++] = '\n';
    size_t sent = 0;
    while (sent < used) {
        ssize_t count = write(client_fd, buffer + sent, used - sent);
        if (count <= 0) break;
        sent += (size_t)count;
    }
    close(client_fd);
}

int main(void) {
    signal(SIGPIPE, SIG_IGN);
    server_fd = socket(AF_UNIX, SOCK_STREAM, 0);
    if (server_fd < 0) {
        perror("socket");
        return EXIT_FAILURE;
    }

    struct sockaddr_un address = {0};
    address.sun_family = AF_UNIX;
    strncpy(address.sun_path, SOCKET_PATH, sizeof(address.sun_path) - 1);
    unlink(SOCKET_PATH);

    if (bind(server_fd, (struct sockaddr *)&address, sizeof(address)) < 0 || listen(server_fd, 16) < 0) {
        perror("bind/listen");
        close(server_fd);
        return EXIT_FAILURE;
    }

    fprintf(stderr, "lowercase service listening on %s\n", SOCKET_PATH);
    signal(SIGINT, stop_service);
    signal(SIGTERM, stop_service);
    for (;;) {
        int client_fd = accept(server_fd, NULL, NULL);
        if (client_fd < 0) {
            if (errno == EINTR) continue;
            if (errno == EBADF || errno == EINVAL) break;
            perror("accept");
            continue;
        }
        handle_client(client_fd);
    }
    server_fd = -1;
    unlink(SOCKET_PATH);
    return EXIT_SUCCESS;
}
