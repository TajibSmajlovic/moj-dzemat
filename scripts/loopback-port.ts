import net from "node:net";

/** Finds a port on 127.0.0.1 that is free now. The caller's server must bind it right away. */
export function reserveLoopbackPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();

    server.addListener("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();

      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("Could not reserve a loopback port."));

        return;
      }

      server.close((error) => (error ? reject(error) : resolve(address.port)));
    });
  });
}
