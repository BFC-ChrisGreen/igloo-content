// Turns six 90-degree face renders (or one cubemap) into a 2:1 equirectangular image for the Igloo.
// Direction maths matches IglooMath.UVToDirection: front = +Z, bearings clockwise from above.
Shader "Hidden/IglooCore/Equirect"
{
    Properties
    {
        _MainTex ("Unused", 2D) = "black" {}
    }
    SubShader
    {
        Cull Off ZWrite Off ZTest Always

        Pass
        {
            CGPROGRAM
            #pragma vertex vert_img
            #pragma fragment frag
            #pragma multi_compile_local _ _IGLOO_CUBEMAP
            #include "UnityCG.cginc"

            sampler2D _Face0, _Face1, _Face2, _Face3, _Face4, _Face5;
            float4 _FaceF[6];   // camera forward, world space
            float4 _FaceR[6];   // camera right
            float4 _FaceU[6];   // camera up
            float _TanHalf;     // tan(fov / 2) of the face cameras
            samplerCUBE _Cube;

            float _YawDeg;      // bearing at the centre of the image
            float _FloorFlip;   // 1 = turn everything below _FloorLatDeg by 180 degrees
            float _FloorLatDeg;

            float3 DirFromUV(float2 uv)
            {
                float bearing = (uv.x - 0.5) * 360.0 + _YawDeg;
                float elevation = (uv.y - 0.5) * 180.0;
                if (_FloorFlip > 0.5 && elevation < _FloorLatDeg) bearing += 180.0;
                float lon = radians(bearing);
                float lat = radians(elevation);
                float c = cos(lat);
                return float3(c * sin(lon), sin(lat), c * cos(lon));
            }

            float4 SampleFace(sampler2D tex, float3 d, int i)
            {
                float z = dot(d, _FaceF[i].xyz);
                float2 ndc = float2(dot(d, _FaceR[i].xyz), dot(d, _FaceU[i].xyz)) / (z * _TanHalf);
                return tex2Dlod(tex, float4(ndc * 0.5 + 0.5, 0, 0));
            }

            // Triangular dither of about one 8-bit step, applied in sRGB space, to hide banding in dark gradients.
            float4 Dither(float4 c, float2 pos)
            {
                float n = frac(sin(dot(pos, float2(12.9898, 78.233))) * 43758.5453)
                        + frac(sin(dot(pos, float2(93.9898, 67.345))) * 24634.6345) - 1.0;
                float3 g = LinearToGammaSpace(saturate(c.rgb)) + n / 255.0;
                return float4(GammaToLinearSpace(saturate(g)), 1);
            }

            float4 Sample(float2 uv)
            {
                float3 d = DirFromUV(uv);
            #ifdef _IGLOO_CUBEMAP
                return texCUBElod(_Cube, float4(d, 0));
            #else
                // Pick the face whose forward is closest to the direction.
                int best = 0;
                float bestDot = -2;
                [unroll] for (int f = 0; f < 6; f++)
                {
                    float k = dot(d, _FaceF[f].xyz);
                    if (k > bestDot) { bestDot = k; best = f; }
                }
                if (best == 0) return SampleFace(_Face0, d, 0);
                if (best == 1) return SampleFace(_Face1, d, 1);
                if (best == 2) return SampleFace(_Face2, d, 2);
                if (best == 3) return SampleFace(_Face3, d, 3);
                if (best == 4) return SampleFace(_Face4, d, 4);
                return SampleFace(_Face5, d, 5);
            #endif
            }
            fixed4 frag (v2f_img i) : SV_Target
            {
                return Dither(Sample(i.uv), i.pos.xy);
            }
            ENDCG
        }
    }
    Fallback Off
}
