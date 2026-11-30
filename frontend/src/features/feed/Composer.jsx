import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Send, X } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Avatar from '../../components/Avatar';
import Notice from '../../components/Notice';
import { Spinner } from '../../components/States';
import { mediaApi, postsApi } from '../../lib/api';
import { errorMessage } from '../../lib/format';
import { useAuthStore } from '../../store/authStore';

const MAX_LENGTH = 5000;

export default function Composer() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const inputRef = useRef(null);
  const [content, setContent] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const publish = useMutation({
    mutationFn: async () => {
      let mediaIds = [];
      if (file) { const uploaded = await mediaApi.upload(file, (event) => setUploadProgress(Math.round((event.loaded / (event.total || file.size)) * 100))); mediaIds = uploaded.mediaId ? [uploaded.mediaId] : []; }
      return postsApi.create({ content: content.trim(), mediaIds });
    },
    onSuccess: () => { setContent(''); setFile(null); setPreview(''); if (inputRef.current) inputRef.current.value = ''; setUploadProgress(0); setSuccess(true); queryClient.invalidateQueries({ queryKey: ['posts'] }); setTimeout(() => setSuccess(false), 3200); },
    onError: (err) => { setError(errorMessage(err, 'Could not publish this post.')); setUploadProgress(0); },
  });
  const chooseFile = (event) => { const selected = event.target.files?.[0]; if (!selected) return; if (selected.size > 5 * 1024 * 1024) { setError('Choose an image under 5 MB.'); return; } setError(''); setFile(selected); setPreview(URL.createObjectURL(selected)); };
  const clearSelectedFile = () => { setFile(null); setPreview(''); if (inputRef.current) inputRef.current.value = ''; };
  const canPublish = content.trim().length > 0 && content.length <= MAX_LENGTH && !publish.isPending;
  return <section className="composer surface"><div className="composer-top"><Avatar name={user?.username || user?.id} /><textarea value={content} onChange={(event) => setContent(event.target.value)} placeholder="What’s taking shape?" maxLength={MAX_LENGTH} aria-label="Post content" /></div>{preview && <div className="composer-preview"><img src={preview} alt="Selected preview" /><button className="image-remove" onClick={clearSelectedFile} aria-label="Remove selected image"><X size={16} /></button></div>}{error && <Notice onDismiss={() => setError('')}>{error}</Notice>}{success && <Notice tone="success">Published. Your new post is on its way to the feed.</Notice>}<div className="composer-bottom"><div className="composer-tools"><button className="tool-button" onClick={() => inputRef.current?.click()} disabled={publish.isPending}><ImagePlus size={17} /><span>{file ? file.name : 'Add image'}</span></button><input ref={inputRef} type="file" accept="image/*" onChange={chooseFile} hidden /><span className={content.length > MAX_LENGTH - 100 ? 'char-count warn' : 'char-count'}>{content.length}/{MAX_LENGTH}</span>{publish.isPending && file && <span className="upload-status">Uploading {uploadProgress}%</span>}</div><button className="button button-primary button-small" disabled={!canPublish} onClick={() => { setError(''); publish.mutate(); }}>{publish.isPending ? <Spinner label="Publishing" /> : <>Publish <Send size={15} /></>}</button></div></section>;
}
