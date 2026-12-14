import {decompress} from "./brotli-decoder.mjs";
self.onmessage = ({data}) => {
    try {
        if (!Number.isSafeInteger(data.expected) || data.expected < 1 || data.expected > 96 * 1024 * 1024) throw new Error("Invalid startup size");
        const result = decompress(new Uint8Array(data.bytes));
        if (result.byteLength !== data.expected) throw new Error("Decoded startup size differs from the manifest");
        const bytes = result.byteOffset === 0 && result.byteLength === result.buffer.byteLength
            ? result.buffer : result.slice().buffer;
        self.postMessage({id: data.id, bytes}, [bytes]);
    } catch (error) {
        self.postMessage({id: data.id, error: String(error.message || error)});
    }
};
