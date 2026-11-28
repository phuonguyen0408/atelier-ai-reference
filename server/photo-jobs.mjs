import {randomBytes} from 'node:crypto';

const expired = () => Object.assign(Error('Lượt thử ảnh đã hết hạn hoặc đã xóa.'),{status:404});

export class PhotoJobs {
  constructor({capacity=3, retention=300000, clock=Date.now}={}) {
    this.entries=new Map();
    this.capacity=capacity;
    this.retention=retention;
    this.clock=clock;
    this.active=false;
  }

  sweep() {
    for (const [id,job] of this.entries)
      if (job.until && job.until<=this.clock()) this.remove(id);
  }

  submit(generate) {
    this.sweep();
    if (this.entries.size>=this.capacity) throw Object.assign(Error('Hàng đợi ảnh đang đầy. Hãy thử lại sau.'),{status:429});
    const id=randomBytes(24).toString('base64url');
    this.entries.set(id,{state:'queued',generate,controller:new AbortController()});
    void this.drain();
    return {id,state:this.entries.get(id).state};
  }

  async drain() {
    if (this.active) return;
    this.active=true;
    try {
      for (const [id,job] of this.entries) {
        if (job.state!=='queued') continue;
        job.state='running';
        try {job.image=await job.generate(job.controller.signal);job.state='done';}
        catch(error) {
          job.state='failed';
          job.error=error.status ? error.message : 'Xử lý ảnh thất bại.';
          job.status=error.status || 502;
        } finally {
          delete job.generate;
          if(this.entries.has(id)) {
            job.until=this.clock()+this.retention;
            job.timer=setTimeout(()=>this.remove(id),this.retention);
            job.timer.unref();
          }
        }
      }
    } finally {this.active=false;}
  }

  status(id) {
    this.sweep();
    const job=this.entries.get(id);
    if(!job)throw expired();
    return {state:job.state,image:job.image,error:job.error,status:job.status};
  }

  remove(id) {
    const job=this.entries.get(id);
    if(!job)return false;
    this.entries.delete(id);
    clearTimeout(job.timer);
    job.controller.abort();
    return true;
  }
}
