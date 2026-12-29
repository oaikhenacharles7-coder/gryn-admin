export function attachmentProblem(files){
 if(files.length>8)return 'Choose up to 8 attachments.';
 const large=files.find(file=>file.size>10*1024*1024);
 if(large)return large.name+' exceeds 10 MB. Choose a smaller file.';
 if(files.reduce((total,file)=>total+file.size,0)>15*1024*1024)
  return 'Attachments exceed 15 MB combined. Send some files in a separate email.';
 return '';
}
