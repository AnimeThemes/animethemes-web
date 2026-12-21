import { graphql } from "@/graphql/generated";
import type { UploadVideoInput } from "@/graphql/generated/graphql";
import { mutateWithFiles } from "@/graphql/upload";

const UPLOAD_VIDEO_MUTATION = graphql(`
    mutation UploadVideo($input: UploadVideoInput!, $file: Upload!) {
        uploadVideo(input: $input, file: $file) {
            id
        }
    }
`);

const UPLOAD_AUDIO_MUTATION = graphql(`
    mutation UploadAudio($input: UploadAudioInput!, $file: Upload!) {
        uploadAudio(input: $input, file: $file) {
            id
        }
    }
`);

const UPLOAD_SCRIPT_MUTATION = graphql(`
    mutation UploadScript($input: UploadScriptInput!, $file: Upload!) {
        uploadScript(input: $input, file: $file) {
            id
        }
    }
`);

export async function uploadVideo(input: UploadVideoInput, file: File) {
    return (await mutateWithFiles(UPLOAD_VIDEO_MUTATION, { input, file })).uploadVideo.id;
}

export async function uploadAudio(videoId: number, file: File) {
    return (await mutateWithFiles(UPLOAD_AUDIO_MUTATION, { input: { videoId }, file })).uploadAudio.id;
}

export async function uploadScript(videoId: number, file: File) {
    return (await mutateWithFiles(UPLOAD_SCRIPT_MUTATION, { input: { videoId }, file })).uploadScript.id;
}
