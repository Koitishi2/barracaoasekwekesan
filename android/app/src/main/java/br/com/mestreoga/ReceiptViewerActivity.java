package br.com.mestreoga;

import android.app.Activity;
import android.os.Bundle;
import android.os.ParcelFileDescriptor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.pdf.PdfRenderer;
import android.view.Gravity;
import android.widget.*;
import java.io.File;

public final class ReceiptViewerActivity extends Activity {
    private PdfRenderer pdf;
    private ImageView image;
    private TextView status;
    private Button previous,next;
    private Bitmap bitmap;
    private int page=0;
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        String ext=getIntent().getStringExtra("extension");
        if(!"pdf".equals(ext)&&!"png".equals(ext)&&!"jpg".equals(ext)){finish();return;}
        LinearLayout layout=new LinearLayout(this);layout.setOrientation(LinearLayout.VERTICAL);
        layout.setBackgroundColor(0xff241322);layout.setPadding(12,12,12,12);setContentView(layout);
        Button close=new Button(this);close.setText("Fechar comprovante");close.setOnClickListener(v->finish());layout.addView(close);
        ScrollView scroll=new ScrollView(this);
        layout.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        image=new ImageView(this);image.setAdjustViewBounds(true);image.setScaleType(ImageView.ScaleType.FIT_CENTER);
        scroll.addView(image);
        LinearLayout controls=new LinearLayout(this);controls.setGravity(Gravity.CENTER);layout.addView(controls);
        previous=new Button(this);previous.setText("Anterior");controls.addView(previous);
        status=new TextView(this);status.setTextColor(Color.WHITE);status.setPadding(12,0,12,0);controls.addView(status);
        next=new Button(this);next.setText("Próxima");controls.addView(next);
        previous.setOnClickListener(v->{if(page>0){page--;renderPage();scroll.scrollTo(0,0);}});
        next.setOnClickListener(v->{if(pdf!=null&&page+1<pdf.getPageCount()){page++;renderPage();scroll.scrollTo(0,0);}});
        try{
            File file=new File(new File(getCacheDir(),"receipts"),"receipt."+ext);
            if("pdf".equals(ext)){
                ParcelFileDescriptor fd=ParcelFileDescriptor.open(file,ParcelFileDescriptor.MODE_READ_ONLY);
                try{pdf=new PdfRenderer(fd);}catch(Exception e){fd.close();throw e;}
                if(state!=null)page=Math.min(state.getInt("page",0),pdf.getPageCount()-1);
                renderPage();
            }else{
                BitmapFactory.Options opts=new BitmapFactory.Options();opts.inJustDecodeBounds=true;
                BitmapFactory.decodeFile(file.getPath(),opts);opts.inSampleSize=1;
                while(opts.outWidth/opts.inSampleSize>2048||opts.outHeight/opts.inSampleSize>4096)opts.inSampleSize*=2;
                opts.inJustDecodeBounds=false;bitmap=BitmapFactory.decodeFile(file.getPath(),opts);
                if(bitmap==null)throw new IllegalArgumentException();
                image.setImageBitmap(bitmap);controls.setVisibility(android.view.View.GONE);
            }
        }catch(Exception e){Toast.makeText(this,"Não foi possível exibir o comprovante.",Toast.LENGTH_LONG).show();finish();}
    }
    private void renderPage(){
        try(PdfRenderer.Page p=pdf.openPage(page)){
            int width=Math.min(1600,Math.max(800,getResources().getDisplayMetrics().widthPixels));
            int height=Math.min(4096,Math.max(1,(int)((double)p.getHeight()*width/p.getWidth())));
            Bitmap fresh=Bitmap.createBitmap(width,height,Bitmap.Config.ARGB_8888);fresh.eraseColor(Color.WHITE);
            p.render(fresh,null,null,PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
            image.setImageBitmap(fresh);bitmap=fresh;
            status.setText((page+1)+" / "+pdf.getPageCount());
            previous.setEnabled(page>0);next.setEnabled(page+1<pdf.getPageCount());
        }catch(Exception e){Toast.makeText(this,"Não foi possível exibir esta página.",Toast.LENGTH_LONG).show();}
    }
    @Override protected void onSaveInstanceState(Bundle out){super.onSaveInstanceState(out);out.putInt("page",page);}
    @Override protected void onDestroy(){if(pdf!=null)pdf.close();super.onDestroy();}
}
